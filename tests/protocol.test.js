import test from "node:test";
import assert from "node:assert/strict";
import { parseJsonArtifact, validateManifest, validateNetwork } from "../src/protocol.js";

const validManifest = {
  networks: [{ name: "directory", front_man: "directory_agent", hocon: "./networks/directory.json" }],
};

const validNetwork = {
  tools: [
    { name: "directory_agent", function: { description: "Finds services" }, tools: [] },
  ],
};

test("accepts a manifest with one exact network entry", () => {
  assert.equal(validateManifest(validManifest), validManifest);
});

test("rejects duplicate network names", () => {
  assert.throws(() => validateManifest({
    networks: [...validManifest.networks, ...validManifest.networks],
  }), /Duplicate network name/);
});

test("rejects an empty or malformed manifest", () => {
  assert.throws(() => validateManifest({ networks: [] }), /at least one network/);
  assert.throws(() => validateManifest(null), /must be an object/);
});

test("accepts a network whose front agent is defined", () => {
  assert.equal(validateNetwork(validNetwork, "directory_agent"), validNetwork);
});

test("rejects missing front agents and unresolved local references", () => {
  assert.throws(() => validateNetwork(validNetwork, "missing"), /Front agent/);
  assert.throws(() => validateNetwork({
    tools: [{ name: "directory_agent", tools: ["missing_agent"] }],
  }, "directory_agent"), /references missing local tool/);
});

test("rejects duplicate agent and tool names", () => {
  assert.throws(() => validateNetwork({
    tools: [{ name: "same" }, { name: "same" }],
  }), /Duplicate tool or agent name/);
});

test("reports malformed JSON with a useful label", () => {
  assert.throws(() => parseJsonArtifact("{", "manifest"), /manifest is not valid JSON/);
});
