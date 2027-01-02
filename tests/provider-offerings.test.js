import test from "node:test";
import assert from "node:assert/strict";
import { publishedOfferings } from "../scripts/provider-offerings.mjs";

const item = { id: "a", name: "A" };

test("accepts both published catalog shapes", () => {
  assert.equal(publishedOfferings({ services: [item] }).length, 1);
  assert.equal(publishedOfferings({ capabilities: [item] }).length, 1);
});

test("rejects missing, empty or malformed offerings", () => {
  for (const catalog of [undefined, {}, { services: [] }, { services: "x" }, { services: [{}] }]) {
    assert.equal(publishedOfferings(catalog).length, 0);
  }
});
