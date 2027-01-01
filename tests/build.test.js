import test from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { buildStaticSite } from "../scripts/build.mjs";

test("production build publishes the site and its imported source modules", async () => {
  const root = await mkdtemp(path.join(os.tmpdir(), "osn-build-"));
  try {
    const publicDir = path.join(root, "public");
    const sourceDir = path.join(root, "src");
    const outputDir = path.join(root, "dist");
    const { mkdir, writeFile } = await import("node:fs/promises");
    await mkdir(path.join(publicDir, "runtime"), { recursive: true });
    await mkdir(sourceDir, { recursive: true });
    await writeFile(path.join(publicDir, "index.html"), "<!doctype html>");
    await writeFile(path.join(publicDir, "runtime", "sandbox-worker.js"), "self.onmessage = () => {};");
    await writeFile(path.join(sourceDir, "protocol.js"), "export const ready = true;");
    const result = await buildStaticSite({ root, outputDirectory: outputDir });
    assert.equal(await readFile(result.entrypoint, "utf8"), "<!doctype html>");
    assert.equal(await readFile(result.protocolModule, "utf8"), "export const ready = true;");
    assert.equal(await readFile(result.worker, "utf8"), "self.onmessage = () => {};");
  } finally {
    await rm(root, { recursive: true, force: true });
  }
});

test("production build refuses to overwrite the repository root or an external directory", async () => {
  const root = await mkdtemp(path.join(os.tmpdir(), "osn-build-"));
  const outside = await mkdtemp(path.join(os.tmpdir(), "osn-outside-"));
  try {
    await assert.rejects(buildStaticSite({ root, outputDirectory: root }), /child directory/);
    await assert.rejects(buildStaticSite({ root, outputDirectory: path.join(outside, "dist") }), /child directory/);
  } finally {
    await rm(root, { recursive: true, force: true });
    await rm(outside, { recursive: true, force: true });
  }
});
