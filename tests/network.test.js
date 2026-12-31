import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { validateManifest, validateNetwork } from "../src/protocol.js";

async function readJson(path) {
  return JSON.parse(await readFile(new URL(path, import.meta.url), "utf8"));
}

test("the directory manifest and portable network agree", async () => {
  const manifest = validateManifest(await readJson("../public/agent-manifest.json"));
  const entry = manifest.networks.find((item) => item.name === "service_directory");
  const network = validateNetwork(await readJson("../public/networks/service_directory.json"), entry.front_man);
  assert.equal(entry.hocon, "./networks/service_directory.json");
  const links = await readJson("../public/links.json");
  assert.equal(links.networks.service_directory[network.tools[0].tools[0]], network.tools[0].tools[0]);
  assert.equal(network.link_labels["http://localhost:4174/partners/brightgrid/provider_profile"], "BrightGrid Services · fictional demo provider");
  assert.deepEqual(network.tools[0].tools, ["http://localhost:4174/partners/brightgrid/provider_profile"]);
});

test("the provider publishes a valid agent network and action bridge", async () => {
  const manifest = validateManifest(await readJson("../public/partners/brightgrid/agent-manifest.json"));
  const entry = manifest.networks.find((item) => item.name === "provider_profile");
  const network = validateNetwork(await readJson("../public/partners/brightgrid/provider_profile.network.json"), entry.front_man);
  assert.ok(network.tools.some((item) => item.name === "website_get_provider_catalog" && item.toolbox));
  const bridge = await readJson("../public/partners/brightgrid/bridge/agent-manifest.json");
  assert.equal(bridge.actions.module, "./bridge-actions.js");
});
