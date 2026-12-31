import test from "node:test";
import assert from "node:assert/strict";
import { createServer } from "node:net";
import { createStaticServer, resolveRequestPath } from "../scripts/serve.mjs";

test("resolves public files and rejects path traversal", () => {
  assert.match(resolveRequestPath("/agent-manifest.json"), /public[\\/]agent-manifest\.json$/);
  assert.throws(() => resolveRequestPath("/%2e%2e/package.json"), /outside the served directory/);
  assert.throws(() => resolveRequestPath("/%2e%2e%2f%2e%2e%2fetc/passwd"), /outside the served directory/);
});

test("serves public artifacts with cross-origin read headers and no cookies", async (t) => {
  const server = createStaticServer();
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  t.after(() => new Promise((resolve) => server.close(resolve)));
  const address = server.address();
  const origin = `http://127.0.0.1:${address.port}`;

  const manifest = await fetch(`${origin}/agent-manifest.json`);
  assert.equal(manifest.status, 200);
  assert.equal(manifest.headers.get("access-control-allow-origin"), "*");
  assert.equal(manifest.headers.get("cross-origin-resource-policy"), "cross-origin");
  assert.equal(manifest.headers.get("x-content-type-options"), "nosniff");
  assert.match(manifest.headers.get("content-type"), /application\/json/);

  const options = await fetch(`${origin}/agent-manifest.json`, { method: "OPTIONS" });
  assert.equal(options.status, 204);
  assert.match(options.headers.get("access-control-allow-methods"), /GET/);

  const denied = await fetch(`${origin}/agent-manifest.json`, { method: "POST" });
  assert.equal(denied.status, 405);

  const head = await fetch(`${origin}/agent-manifest.json`, { method: "HEAD" });
  assert.equal(head.status, 200);
  assert.equal(await head.text(), "");
});
