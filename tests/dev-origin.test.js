import test from "node:test";
import assert from "node:assert/strict";
import { devServerUrl } from "../scripts/serve.mjs";
import { registerActions } from "../public/partners/brightgrid/bridge/bridge-actions.js";
import { resolvePeer } from "../src/peer.js";

test("printed dev URL is an origin the demo bridge accepts", () => {
  const actions = [];
  registerActions({ register: (a) => actions.push(a) });
  assert.ok(actions[0].callerOrigins.includes(new URL(devServerUrl(4173)).origin));
});

test("declining a cross-origin artifact reports the manifest request", async () => {
  const manifest = { networks: [{ name: "n", front_man: "a", hocon: "https://other.example/n.json" }] };
  const urls = [];
  const result = await resolvePeer("https://peer.example/n", {
    consent: ({ origin }) => origin === "https://peer.example",
    fetchImpl: async (url) => { urls.push(url); return new Response(JSON.stringify(manifest)); },
  });
  assert.equal(result.status, "declined");
  assert.equal(result.requestSent, true);
  assert.equal(urls.length, 1);
});
