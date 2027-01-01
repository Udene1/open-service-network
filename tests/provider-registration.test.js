import test from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, mkdir, readFile, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { createProvider } from "../scripts/create-provider.mjs";
import { registerProvider } from "../scripts/register-provider.mjs";
import { validatePublication } from "../src/publication.js";

async function fixture(t) {
  const root = await mkdtemp(path.join(os.tmpdir(), "osn-register-provider-"));
  t.after(() => rm(root, { recursive: true, force: true }));
  await mkdir(path.join(root, "networks"), { recursive: true });
  await writeFile(path.join(root, "agent-manifest.json"), JSON.stringify({
    brand: "Directory",
    networks: [{ name: "service_directory", front_man: "service_directory_agent", hocon: "./networks/service_directory.json" }],
    peer_policy: { mode: "closed" }, allowed_peers: [],
  }, null, 2));
  await writeFile(path.join(root, "networks/service_directory.json"), JSON.stringify({
    tools: [{
      name: "service_directory_agent",
      function: { description: "Find providers.", parameters: { type: "object", properties: {}, required: [] } },
      instructions: "Discover providers using linked networks.", tools: [],
    }],
  }, null, 2));
  await writeFile(path.join(root, "links.json"), JSON.stringify({ version: 1, networks: { service_directory: {} } }, null, 2));
  await createProvider({ slug: "northstar-services", name: "Northstar Services", callerOrigin: "https://directory.example", publicDirectory: root });
  return root;
}

const registration = root => registerProvider({
  slug: "northstar-services",
  providerUrl: "https://provider.example/partners/northstar-services/provider_profile",
  directoryOrigin: "https://directory.example",
  publicDirectory: root,
});

test("registers a generated provider in directory network, links and closed origin allowlist", async (t) => {
  const root = await fixture(t);
  const result = await registration(root);
  assert.equal(result.allowedOrigin, "https://provider.example");
  const manifest = JSON.parse(await readFile(path.join(root, "agent-manifest.json"), "utf8"));
  const network = JSON.parse(await readFile(path.join(root, "networks/service_directory.json"), "utf8"));
  const links = JSON.parse(await readFile(path.join(root, "links.json"), "utf8"));
  assert.deepEqual(manifest.allowed_peers, ["https://provider.example"]);
  assert.ok(network.tools[0].tools.includes(result.providerNetwork));
  assert.equal(links.networks.service_directory[result.providerNetwork], result.providerNetwork);
  assert.match(network.tools[0].instructions, /Northstar Services/);
  const report = await validatePublication(root);
  assert.equal(report.manifests, 3);
  assert.equal(report.networks, 2);
});

test("provider registration is idempotent and does not duplicate network tools", async (t) => {
  const root = await fixture(t);
  await registration(root);
  await registration(root);
  const network = JSON.parse(await readFile(path.join(root, "networks/service_directory.json"), "utf8"));
  assert.equal(network.tools[0].tools.filter(item => item.includes("northstar-services/provider_profile")).length, 1);
});

test("registration refuses non-HTTPS external origins and mismatched bridge callers", async (t) => {
  const root = await fixture(t);
  await assert.rejects(registerProvider({
    slug: "northstar-services",
    providerUrl: "http://provider.example/partners/northstar-services/provider_profile",
    directoryOrigin: "https://directory.example",
    publicDirectory: root,
  }), /must be HTTPS/);
  await assert.rejects(registerProvider({
    slug: "northstar-services",
    providerUrl: "https://other.example/partners/northstar-services/provider_profile",
    directoryOrigin: "https://other-directory.example",
    publicDirectory: root,
  }), /callerOrigins does not include the exact directory origin/);
});


test("does not accept a caller origin mentioned only in a bridge comment", async (t) => {
  const root = await fixture(t);
  const bridgePath = path.join(root, "partners/northstar-services/bridge/bridge-actions.js");
  const source = await readFile(bridgePath, "utf8");
  await writeFile(bridgePath, source + "\\n// stale example: \\\"https://other-directory.example\\\"\\n");
  await assert.rejects(registerProvider({
    slug: "northstar-services",
    providerUrl: "https://provider.example/partners/northstar-services/provider_profile",
    directoryOrigin: "https://other-directory.example",
    publicDirectory: root,
  }), /callerOrigins does not include the exact directory origin/);
});

const EVIL = "https://other-directory.example";
const decl = `\n    callerOrigins: ["${EVIL}"],\n`;
const spoofs = {
  "block comment": (s) => `/*${decl}*/\n${s}`,
  "template literal": (s) => `const doc = \`${decl}\`;\n${s}`,
  "unused object": (s) => `const unused = {${decl}};\n${s}`,
  "later override": (s) => s.replace(/callerOrigins: .*,/, `callerOrigins: ["${EVIL}"],\n    ["caller" + "Origins"]: [],`),
  "unterminated source": (s) => `${s}/*${decl}`,
};
for (const [label, spoof] of Object.entries(spoofs)) {
  test(`refuses a spoofed callerOrigins: ${label}`, async (t) => {
    const root = await fixture(t);
    const file = path.join(root, "partners/northstar-services/bridge/bridge-actions.js");
    await writeFile(file, spoof(await readFile(file, "utf8")));
    await assert.rejects(registerProvider({
      slug: "northstar-services",
      providerUrl: "https://provider.example/partners/northstar-services/provider_profile",
      directoryOrigin: EVIL,
      publicDirectory: root,
    }), /callerOrigins does not include/);
  });
}
