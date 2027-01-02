import test from "node:test";
import assert from "node:assert/strict";
import { PROVIDER_CATALOG } from "../public/partners/brightgrid/data.js";
import { registerActions as registerLocal } from "../public/partners/brightgrid/site-actions.js";
import { registerActions as registerBridge } from "../public/partners/brightgrid/bridge/bridge-actions.js";

const DIRECTORY_ORIGIN = "https://open-service-network-udenes-projects-8089646b.vercel.app";

test("provider page registers a read-only catalog action", async () => {
  const registered = [];
  registerLocal({ register: (definition) => registered.push(definition) });
  assert.equal(registered.length, 1);
  assert.equal(registered[0].name, "get_provider_catalog");
  assert.equal(registered[0].effect, "read");
  assert.deepEqual(await registered[0].execute({}), PROVIDER_CATALOG);
});

test("provider bridge shares only the public catalog to its configured caller", async () => {
  const registered = [];
  registerBridge({ register: (definition) => registered.push(definition) });
  assert.equal(registered.length, 1);
  assert.equal(registered[0].availability, "bridge");
  assert.deepEqual(registered[0].callerOrigins, [DIRECTORY_ORIGIN]);
  assert.deepEqual(await registered[0].execute({}), PROVIDER_CATALOG);
});

test("provider bridge does not publish its catalog to unrelated origins", async () => {
  const registered = [];
  registerBridge({ register: (definition) => registered.push(definition) });
  const allowed = registered[0].callerOrigins;
  assert.deepEqual(allowed, [DIRECTORY_ORIGIN]);
  assert.equal(allowed.includes("*"), false);
  assert.equal(allowed.includes("http://127.0.0.1:4173"), false);
});
