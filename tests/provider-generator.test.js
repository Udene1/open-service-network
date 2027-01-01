import test from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { createProvider, validateProviderInput } from "../scripts/create-provider.mjs";
import { validatePublication } from "../src/publication.js";

test("provider generator creates a complete, validated read-only publication", async (t) => {
  const root = await mkdtemp(path.join(os.tmpdir(), "osn-provider-generator-"));
  t.after(() => rm(root, { recursive: true, force: true }));
  const result = await createProvider({
    slug: "northstar-services",
    name: "Northstar Services",
    callerOrigin: "https://directory.example",
    publicDirectory: root,
  });
  assert.equal(result.files.length, 10);
  const bridge = await readFile(path.join(result.directory, "bridge/bridge-actions.js"), "utf8");
  assert.match(bridge, /callerOrigins: \["https:\/\/directory\.example"\]/);
  assert.doesNotMatch(bridge, /callerOrigins: \["\*"\]/);
  const report = await validatePublication(root);
  assert.equal(report.manifests, 2);
  assert.equal(report.networks, 1);
  assert.equal(report.bridges, 1);
});

test("provider generator refuses unsafe slugs and wildcard or non-loopback HTTP callers", () => {
  assert.throws(() => validateProviderInput({ slug: "../escape", name: "Example", callerOrigin: "https://directory.example" }), /kebab-case/);
  assert.throws(() => validateProviderInput({ slug: "example", name: "Example", callerOrigin: "*" }), /valid HTTP\(S\) origin/);
  assert.throws(() => validateProviderInput({ slug: "example", name: "Example", callerOrigin: "http://directory.example" }), /exact HTTPS origin/);
  assert.throws(() => validateProviderInput({ slug: "example", name: "Example", callerOrigin: "https://directory.example/path" }), /exact HTTPS origin/);
});

test("provider generator never overwrites an existing provider", async (t) => {
  const root = await mkdtemp(path.join(os.tmpdir(), "osn-provider-existing-"));
  t.after(() => rm(root, { recursive: true, force: true }));
  await createProvider({ slug: "northstar", name: "Northstar", callerOrigin: "https://directory.example", publicDirectory: root });
  await assert.rejects(createProvider({ slug: "northstar", name: "Replacement", callerOrigin: "https://directory.example", publicDirectory: root }), /already exists/);
  const manifest = JSON.parse(await readFile(path.join(root, "partners/northstar/agent-manifest.json"), "utf8"));
  assert.equal(manifest.brand, "Northstar");
});

test("provider names are HTML-escaped in generated pages", async (t) => {
  const root = await mkdtemp(path.join(os.tmpdir(), "osn-provider-html-"));
  t.after(() => rm(root, { recursive: true, force: true }));
  const result = await createProvider({
    slug: "safe-provider",
    name: '<img src=x onerror="alert(1)">',
    callerOrigin: "https://directory.example",
    publicDirectory: root,
  });
  const html = await readFile(path.join(result.directory, "index.html"), "utf8");
  assert.match(html, /&lt;img src=x onerror=&quot;alert\(1\)&quot;&gt;/);
  assert.doesNotMatch(html, /<img src=x/);
});
