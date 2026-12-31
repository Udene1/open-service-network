const isRecord = (value) =>
  value !== null && typeof value === "object" && !Array.isArray(value);

function requireString(value, label) {
  if (typeof value !== "string" || value.trim() === "") {
    throw new TypeError(`${label} must be a non-empty string`);
  }
}

/**
 * Validate the public manifest shape needed for exact network resolution.
 * Unknown extension fields are intentionally preserved and allowed.
 */
export function validateManifest(manifest) {
  if (!isRecord(manifest)) throw new TypeError("Manifest must be an object");
  if (!Array.isArray(manifest.networks) || manifest.networks.length === 0) {
    throw new TypeError("Manifest must publish at least one network");
  }

  const names = new Set();
  for (const [index, entry] of manifest.networks.entries()) {
    const label = `Manifest network at index ${index}`;
    if (!isRecord(entry)) throw new TypeError(`${label} must be an object`);
    requireString(entry.name, `${label}.name`);
    requireString(entry.front_man, `${label}.front_man`);
    requireString(entry.hocon, `${label}.hocon`);
    if (names.has(entry.name)) {
      throw new TypeError(`Duplicate network name: ${entry.name}`);
    }
    names.add(entry.name);
  }

  if (manifest.allowed_peers !== undefined &&
      (!Array.isArray(manifest.allowed_peers) ||
       manifest.allowed_peers.some((origin) => typeof origin !== "string"))) {
    throw new TypeError("allowed_peers must be an array of origins");
  }

  return manifest;
}

/**
 * Validate the portable, resolved network data profile.
 * This deliberately checks structural invariants without pretending to be a
 * complete Neuro SAN HOCON schema validator.
 */
export function validateNetwork(network, expectedFrontMan) {
  if (!isRecord(network)) throw new TypeError("Network definition must be an object");
  if (!Array.isArray(network.tools) || network.tools.length === 0) {
    throw new TypeError("Network definition must contain a non-empty tools array");
  }

  const names = new Set();
  for (const [index, tool] of network.tools.entries()) {
    const label = `Network tool at index ${index}`;
    if (!isRecord(tool)) throw new TypeError(`${label} must be an object`);
    requireString(tool.name, `${label}.name`);
    if (names.has(tool.name)) throw new TypeError(`Duplicate tool or agent name: ${tool.name}`);
    names.add(tool.name);
  }

  if (expectedFrontMan && !names.has(expectedFrontMan)) {
    throw new TypeError(`Front agent "${expectedFrontMan}" is not defined in the network`);
  }

  for (const tool of network.tools) {
    if (!Array.isArray(tool.tools)) continue;
    for (const reference of tool.tools) {
      if (typeof reference === "string" && !/^https?:\/\//i.test(reference) &&
          !names.has(reference) && !Object.hasOwn(network.link_labels || {}, reference)) {
        throw new TypeError(`Agent "${tool.name}" references missing local tool "${reference}"`);
      }
    }
  }

  return network;
}

export function parseJsonArtifact(source, label = "JSON artifact") {
  if (typeof source !== "string") throw new TypeError(`${label} must be text`);
  try {
    return JSON.parse(source);
  } catch (error) {
    throw new SyntaxError(`${label} is not valid JSON: ${error.message}`);
  }
}
