import test from "node:test";
import assert from "node:assert/strict";
import { ActionRegistry } from "../public/runtime/actions.js";
import { bridgeActionsForCaller } from "../public/runtime/action-transport.js";

const schema = { type: "object", properties: {}, additionalProperties: false };

function registry() {
  const actions = new ActionRegistry();
  const scope = { base: "https://provider.example/", network: "provider_profile" };
  const add = (name, callerOrigins, availability = "bridge") => actions.register(scope, {
    name, description: `${name} description`, inputSchema: schema, effect: "read",
    availability, callerOrigins,
  }, async () => ({ ok: true }));
  add("directory_only", ["https://directory.example"]);
  add("other_site_only", ["https://other.example"]);
  add("public_read", ["*" ]);
  add("local_only", ["https://directory.example"], "local-only");
  return actions;
}

test("bridge catalog is filtered by exact caller origin", () => {
  const actions = registry();
  assert.deepEqual(bridgeActionsForCaller(actions, "https://directory.example").map(x => x.name), ["directory_only", "public_read"]);
  assert.deepEqual(bridgeActionsForCaller(actions, "https://other.example").map(x => x.name), ["other_site_only", "public_read"]);
  assert.deepEqual(bridgeActionsForCaller(actions, "https://unlisted.example").map(x => x.name), ["public_read"]);
});

test("opaque, malformed and non-origin caller values receive no bridge actions", () => {
  const actions = registry();
  for (const origin of ["null", "", "not a url", "https://directory.example/path", "javascript:alert(1)"]) {
    assert.deepEqual(bridgeActionsForCaller(actions, origin), [], origin);
  }
});
