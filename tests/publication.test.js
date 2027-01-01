import test from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, mkdir, readFile, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { validatePublication } from "../src/publication.js";

const writeJson = (file, value) => writeFile(file, JSON.stringify(value, null, 2));

async function fixture(t) {
  const root = await mkdtemp(path.join(os.tmpdir(), "osn-publication-"));
  t.after(() => rm(root, { recursive: true, force: true }));
  await mkdir(path.join(root, "networks"), { recursive: true });
  await writeJson(path.join(root, "agent-manifest.json"), {
    networks: [{ name: "directory", front_man: "directory_agent", hocon: "./networks/directory.json" }],
    peer_policy: { mode: "closed" },
    allowed_peers: ["https://provider.example"],
  });
  await writeJson(path.join(root, "networks/directory.json"), {
    tools: [{ name: "directory_agent", tools: ["https://provider.example/network"] }],
  });
  await writeJson(path.join(root, "links.json"), {
    version: 1,
    networks: { directory: { "https://provider.example/network": "https://provider.example/network" } },
  });
  return root;
}

test("validates every real publication, network, action asset and peer binding", async () => {
  const report = await validatePublication(new URL("../public/", import.meta.url).pathname);
  assert.equal(report.manifests, report.publications.length);
  assert.equal(report.networks, report.publications.reduce((total, item) => total + item.networks.length, 0));
  assert.equal(report.bridges, report.publications.filter((item) => item.kind === "action-bridge").length);
  assert.ok(report.publications.some((item) => item.kind === "action-bridge"));
  const directoryManifest = JSON.parse(await readFile(new URL("../public/agent-manifest.json", import.meta.url), "utf8"));
  const expectedPeerOrigin = directoryManifest.allowed_peers[0];
  assert.ok(report.publications.some((item) => item.networks.some((network) => network.peerOrigins.includes(expectedPeerOrigin))));
});

test("rejects a remote reference without an exact links.json binding", async (t) => {
  const root = await fixture(t);
  await writeJson(path.join(root, "links.json"), { version: 1, networks: { directory: {} } });
  await assert.rejects(validatePublication(root), /unbound peer reference/);
});

test("rejects a peer outside a closed manifest allowlist", async (t) => {
  const root = await fixture(t);
  await writeJson(path.join(root, "agent-manifest.json"), {
    networks: [{ name: "directory", front_man: "directory_agent", hocon: "./networks/directory.json" }],
    peer_policy: { mode: "closed" }, allowed_peers: [],
  });
  await assert.rejects(validatePublication(root), /not in allowed_peers/);
});

test("rejects network artifact path traversal", async (t) => {
  const root = await fixture(t);
  await writeJson(path.join(root, "agent-manifest.json"), {
    networks: [{ name: "directory", front_man: "directory_agent", hocon: "../outside.json" }],
  });
  await assert.rejects(validatePublication(root), /clean relative asset path|escapes its publishing directory/);
});


test("resolves an exact reference through links.json before checking the target origin", async (t) => {
  const root = await fixture(t);
  await writeJson(path.join(root, "agent-manifest.json"), {
    networks: [{ name: "directory", front_man: "directory_agent", hocon: "./networks/directory.json" }],
    peer_policy: { mode: "closed" }, allowed_peers: ["https://provider-edge.example"],
  });
  await writeJson(path.join(root, "links.json"), {
    version: 1, networks: { directory: {
      "https://provider.example/network": "https://provider-edge.example/published/network",
    } },
  });
  const report = await validatePublication(root);
  assert.deepEqual(report.publications[0].networks[0].peerOrigins, ["https://provider-edge.example"]);
});

test("rejects a non-origin allowed_peers entry even when no peer is referenced", async (t) => {
  const root = await fixture(t);
  await writeJson(path.join(root, "networks/directory.json"), { tools: [{ name: "directory_agent", tools: [] }] });
  await writeJson(path.join(root, "agent-manifest.json"), {
    networks: [{ name: "directory", front_man: "directory_agent", hocon: "./networks/directory.json" }],
    peer_policy: { mode: "closed" }, allowed_peers: ["https://provider.example/path"],
  });
  await assert.rejects(validatePublication(root), /exact origins/);
});


test("rejects URL-encoded traversal in a published asset path", async (t) => {
  const root = await fixture(t);
  await writeJson(path.join(root, "agent-manifest.json"), {
    networks: [{ name: "directory", front_man: "directory_agent", hocon: "%2e%2e/outside.json" }],
  });
  await assert.rejects(validatePublication(root), /escapes its publishing directory/);
});


test("rejects remote HTTP peer bindings while preserving loopback development", async (t) => {
  const root = await fixture(t);
  await writeJson(path.join(root, "links.json"), {
    version: 1, networks: { directory: {
      "http://provider.example/network": "https://provider.example/network",
    } },
  });
  await assert.rejects(validatePublication(root), /non-HTTP peer binding/);
});

test("rejects remote HTTP artifact targets in links.json", async (t) => {
  const root = await fixture(t);
  await writeJson(path.join(root, "links.json"), {
    version: 1, networks: { directory: {
      "https://provider.example/network": "http://provider-edge.example/network",
    } },
  });
  await assert.rejects(validatePublication(root), /non-HTTP peer binding/);
});

test("rejects remote HTTP origins in allowed_peers", async (t) => {
  const root = await fixture(t);
  await writeJson(path.join(root, "agent-manifest.json"), {
    networks: [{ name: "directory", front_man: "directory_agent", hocon: "./networks/directory.json" }],
    peer_policy: { mode: "closed" }, allowed_peers: ["http://provider.example"],
  });
  await assert.rejects(validatePublication(root), /allowed_peers contains an invalid origin/);
});
