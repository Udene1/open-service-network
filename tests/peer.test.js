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
