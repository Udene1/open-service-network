import test from "node:test";
import assert from "node:assert/strict";
import { createStaticServer } from "../scripts/serve.mjs";

test("dev server sends the sandbox CSP on the worker only", async (t) => {
  const server = createStaticServer();
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  t.after(() => server.close());
  const base = `http://127.0.0.1:${server.address().port}`;
  const worker = await fetch(`${base}/runtime/sandbox-worker.js`);
  assert.equal(worker.status, 200);
  assert.equal(worker.headers.get("content-security-policy"), "default-src 'none'; script-src blob:; connect-src 'none'; worker-src 'none'");
  const page = await fetch(`${base}/`);
  assert.equal(page.headers.get("content-security-policy"), null);
});
