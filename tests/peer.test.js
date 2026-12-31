import test from "node:test";
import assert from "node:assert/strict";
import { resolvePeer } from "../src/peer.js";

const manifest = {
  networks: [{ name: "provider", front_man: "provider_agent", hocon: "./provider.json" }],
};
const network = {
  tools: [{ name: "provider_agent", function: { description: "Answers provider questions" }, tools: [] }],
};

function fakeFetch(calls) {
  return async (url) => {
    calls.push(url);
    const body = url.endsWith("agent-manifest.json") ? manifest : network;
    return { ok: true, status: 200, text: async () => JSON.stringify(body) };
  };
}

test("does not contact a peer before consent", async () => {
  const calls = [];
  const result = await resolvePeer("https://provider.example/agents/provider", {
    consent: async () => false,
    fetchImpl: fakeFetch(calls),
  });
  assert.equal(result.status, "declined");
  assert.deepEqual(calls, []);
});

test("loads the exact manifest entry and its network definition after consent", async () => {
  const calls = [];
  const result = await resolvePeer("https://provider.example/agents/provider", {
    consent: async (request) => {
      assert.equal(request.origin, "https://provider.example");
      assert.equal(request.network, "provider");
      return true;
    },
    fetchImpl: fakeFetch(calls),
  });
  assert.equal(result.status, "resolved");
  assert.equal(result.frontMan, "provider_agent");
  assert.deepEqual(calls, [
    "https://provider.example/agents/agent-manifest.json",
    "https://provider.example/agents/provider.json",
  ]);
});

test("fails closed when the requested exact network is absent", async () => {
  const calls = [];
  const fetchImpl = async (url) => {
    calls.push(url);
    return { ok: true, status: 200, text: async () => JSON.stringify({ networks: [{
      name: "other", front_man: "other_agent", hocon: "./other.json",
    }] }) };
  };
  await assert.rejects(resolvePeer("https://provider.example/agents/provider", {
    consent: async () => true,
    fetchImpl,
  }), /exact network "provider"/);
  assert.equal(calls.length, 1);
});

test("rejects insecure non-local peer URLs", async () => {
  await assert.rejects(resolvePeer("http://provider.example/provider", {
    consent: async () => true,
    fetchImpl: fakeFetch([]),
  }), /must use HTTPS/);
});


test("requires separate consent before fetching a cross-origin network artifact", async () => {
  const calls = [];
  const consents = [];
  const fetchImpl = async (url, options) => {
    calls.push({ url, redirect: options.redirect });
    const body = url.endsWith("agent-manifest.json")
      ? { networks: [{ name: "provider", front_man: "provider_agent", hocon: "https://cdn.example/provider.json" }] }
      : network;
    return { ok: true, status: 200, text: async () => JSON.stringify(body) };
  };
  const result = await resolvePeer("https://provider.example/agents/provider", {
    consent: async (request) => {
      consents.push(request.origin);
      return consents.length === 1;
    },
    fetchImpl,
  });
  assert.equal(result.status, "declined");
  assert.deepEqual(consents, ["https://provider.example", "https://cdn.example"]);
  assert.equal(calls.length, 1);
  assert.equal(calls[0].redirect, "error");
});


test("uses credential-free, redirect-blocking requests for both public artifacts", async () => {
  const requests = [];
  const fetchImpl = async (url, options) => {
    requests.push({ url, options });
    const body = url.endsWith("agent-manifest.json") ? manifest : network;
    return { ok: true, status: 200, text: async () => JSON.stringify(body) };
  };
  await resolvePeer("https://provider.example/agents/provider", {
    consent: async () => true,
    fetchImpl,
  });
  assert.equal(requests.length, 2);
  for (const request of requests) {
    assert.equal(request.options.credentials, "omit");
    assert.equal(request.options.redirect, "error");
    assert.equal(request.options.cache, "no-store");
  }
});

test("rejects insecure schemes even on localhost", async () => {
  await assert.rejects(resolvePeer("ftp://localhost/provider", {
    consent: async () => true,
    fetchImpl: fakeFetch([]),
  }), /must use HTTPS/);
});

test("rejects credential-bearing peer URLs", async () => {
  await assert.rejects(resolvePeer("https://user:pass@provider.example/provider", {
    consent: async () => true,
    fetchImpl: fakeFetch([]),
  }), /must not contain credentials/);
});

test("rejects oversized public manifest before parsing", async () => {
  const fetchImpl = async () => ({
    ok: true,
    status: 200,
    headers: { get: () => "3000000" },
    text: async () => "{}",
  });
  await assert.rejects(resolvePeer("https://provider.example/provider", {
    consent: async () => true,
    fetchImpl,
  }), /exceeds the 2097152-byte limit/);
});

test("requires a separate approval for cross-origin artifacts before fetching them", async () => {
  const calls = [];
  const fetchImpl = async (url, options) => {
    calls.push({ url, options });
    const body = url.endsWith("agent-manifest.json")
      ? { networks: [{ name: "provider", front_man: "provider_agent", hocon: "https://cdn.example/provider.json" }] }
      : network;
    return { ok: true, status: 200, text: async () => JSON.stringify(body) };
  };
  const decisions = [true, false];
  const result = await resolvePeer("https://provider.example/agents/provider", {
    consent: async () => decisions.shift(),
    fetchImpl,
  });
  assert.equal(result.status, "declined");
  assert.equal(calls.length, 1);
  assert.match(calls[0].url, /agent-manifest\.json$/);
});


test("loads an approved cross-origin artifact after a second consent decision", async () => {
  const calls = [];
  const approvals = [];
  const fetchImpl = async (url, options) => {
    calls.push({ url, options });
    const body = url.endsWith("agent-manifest.json")
      ? { networks: [{ name: "provider", front_man: "provider_agent", hocon: "https://cdn.example/provider.json" }] }
      : network;
    return { ok: true, status: 200, text: async () => JSON.stringify(body) };
  };
  const result = await resolvePeer("https://provider.example/agents/provider", {
    consent: async (request) => {
      approvals.push(request.origin);
      return true;
    },
    fetchImpl,
  });
  assert.equal(result.status, "resolved");
  assert.deepEqual(approvals, ["https://provider.example", "https://cdn.example"]);
  assert.equal(calls.length, 2);
  assert.match(calls[1].url, /cdn\.example\/provider\.json$/);
});
