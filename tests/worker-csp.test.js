import test from "node:test";
import assert from "node:assert/strict";
import { createStaticServer } from "../scripts/serve.mjs";

test("static server applies the restrictive CSP only to the sandbox worker", async () => {
  const server = createStaticServer();
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  const address = server.address();
  const origin = `http://127.0.0.1:${address.port}`;
  try {
    const worker = await fetch(`${origin}/runtime/sandbox-worker.js`);
    assert.equal(worker.status, 200);
    assert.equal(
      worker.headers.get("content-security-policy"),
      "default-src 'none'; script-src blob:; connect-src 'none'; worker-src 'none'",
    );
    const page = await fetch(`${origin}/index.html`);
    assert.equal(page.status, 200);
    assert.equal(page.headers.get("content-security-policy"), null);
  } finally {
    await new Promise((resolve, reject) => server.close((error) => error ? reject(error) : resolve()));
  }
});
