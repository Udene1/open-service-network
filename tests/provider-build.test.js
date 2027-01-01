import test from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, mkdir, readFile, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { buildProviderSite } from "../scripts/build-provider.mjs";

test("provider build publishes its independent site and shared runtime", async () => {
  const root = await mkdtemp(path.join(os.tmpdir(), "osn-provider-build-"));
  try {
    const provider = path.join(root, "public", "partners", "brightgrid-demo");
    const runtime = path.join(root, "public", "runtime");
    await mkdir(path.join(provider, "bridge"), { recursive: true });
    await mkdir(runtime, { recursive: true });
    await writeFile(path.join(provider, "index.html"), "<h1>Provider</h1>");
    await writeFile(path.join(provider, "agent-manifest.json"), "{}");
    await writeFile(path.join(provider, "bridge", "action-bridge.html"), "<script></script>");
    await writeFile(path.join(runtime, "action-bridge.js"), "export const ready = true;");
    const result = await buildProviderSite({ root, outputDirectory: path.join(root, "dist-provider") });
    assert.equal(await readFile(result.entrypoint, "utf8"), "<h1>Provider</h1>");
    assert.equal(await readFile(result.manifest, "utf8"), "{}");
    assert.equal(await readFile(result.bridge, "utf8"), "<script></script>");
    assert.equal(await readFile(result.runtime, "utf8"), "export const ready = true;");
  } finally {
    await rm(root, { recursive: true, force: true });
  }
});
