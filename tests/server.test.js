import test from "node:test";
import assert from "node:assert/strict";
import { createStaticServer, resolveRequestPath } from "../scripts/serve.mjs";

test("resolves public files and rejects path traversal", () => {
  assert.match(resolveRequestPath("/agent-manifest.json"), /public[\\/]agent-manifest\.json$/);
  assert.throws(() => resolveRequestPath("/%2e%2e%2f%2e%2e%2fetc/passwd"), /outside the served directory/);
  assert.throws(() => resolveRequestPath("/src/%2e%2e%2f..%2fpackage.json"), /outside the served directory/);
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


test("resolves the real provider manifest and network across two local origins", async (t) => {
  const providerServer = createStaticServer();
  const directoryServer = createStaticServer();
  const listen = (server) => new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  await listen(providerServer);
  await listen(directoryServer);
  t.after(async () => {
    await Promise.all([providerServer, directoryServer].map((server) =>
      new Promise((resolve) => server.close(resolve))));
  });

  const providerPort = providerServer.address().port;
  const directoryPort = directoryServer.address().port;
  const providerOrigin = `http://127.0.0.1:${providerPort}`;
  const directoryOrigin = `http://127.0.0.1:${directoryPort}`;
  assert.notEqual(providerOrigin, directoryOrigin);
  const providerUrl = `${providerOrigin}/partners/brightgrid/provider_profile`;
  const { resolvePeer } = await import("../src/peer.js");
  const consentRequests = [];
  const peerFetches = [];
  const result = await resolvePeer(providerUrl, {
    consent: async (request) => {
      consentRequests.push(request);
      return true;
    },
    fetchImpl: async (url, options) => {
      const response = await fetch(url, {
        ...options,
        headers: { ...options.headers, origin: directoryOrigin },
      });
      peerFetches.push({ url, allowOrigin: response.headers.get("access-control-allow-origin") });
      return response;
    },
  });

  assert.equal(result.status, "resolved");
  assert.equal(result.networkName, "provider_profile");
  assert.equal(result.frontMan, "provider_assistant");
  assert.ok(result.network.tools.some((tool) => tool.name === "website_get_provider_catalog"));
  assert.equal(consentRequests.length, 1);
  assert.equal(consentRequests[0].origin, providerOrigin);
  assert.equal(peerFetches.length, 2);
  assert.ok(peerFetches.every((item) => item.allowOrigin === "*"));
  assert.match(result.manifestUrl, /partners\/brightgrid\/agent-manifest\.json$/);
  assert.match(result.artifactUrl, /partners\/brightgrid\/provider_profile\.network\.json$/);
});
