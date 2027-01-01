import test from "node:test";
import assert from "node:assert/strict";
import { resolveSameOriginWorkerUrl } from "../public/runtime/sandbox.js";

test("resolves relative sandbox worker URLs against the page origin", () => {
  assert.equal(
    resolveSameOriginWorkerUrl("/runtime/sandbox-worker.js", "https://directory.example/app"),
    "https://directory.example/runtime/sandbox-worker.js",
  );
});

test("accepts an absolute same-origin sandbox worker URL", () => {
  assert.equal(
    resolveSameOriginWorkerUrl("https://directory.example/runtime/sandbox-worker.js", "https://directory.example/app"),
    "https://directory.example/runtime/sandbox-worker.js",
  );
});

test("rejects cross-origin sandbox worker URLs", () => {
  assert.throws(
    () => resolveSameOriginWorkerUrl("https://attacker.example/worker.js", "https://directory.example/app"),
    /exact origin/,
  );
});

test("rejects non-web protocols and credential-bearing worker URLs", () => {
  assert.throws(
    () => resolveSameOriginWorkerUrl("javascript:alert(1)", "https://directory.example/app"),
    /exact origin/,
  );
  assert.throws(
    () => resolveSameOriginWorkerUrl("https://user:pass@directory.example/worker.js", "https://directory.example/app"),
    /exact origin/,
  );
});
