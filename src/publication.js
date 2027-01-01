import { readdir, readFile } from "node:fs/promises";
import path from "node:path";
import { validateManifest, validateNetwork, parseJsonArtifact } from "./protocol.js";

const isRecord = (value) => value !== null && typeof value === "object" && !Array.isArray(value);
const isHttpUrl = (value) => {
  try {
    const url = new URL(value);
    const local = url.hostname === "localhost" || url.hostname === "127.0.0.1" || url.hostname === "[::1]";
    return (url.protocol === "https:" || (url.protocol === "http:" && local)) &&
      !url.username && !url.password;
  } catch { return false; }
};

async function findManifests(directory) {
  const found = [];
  for (const entry of await readdir(directory, { withFileTypes: true })) {
    if (entry.name === "runtime" || entry.name === "node_modules") continue;
    const full = path.join(directory, entry.name);
    if (entry.isDirectory()) found.push(...await findManifests(full));
    else if (entry.isFile() && entry.name === "agent-manifest.json") found.push(full);
  }
  return found.sort();
}

async function readJson(file, label) {
  return parseJsonArtifact(await readFile(file, "utf8"), label);
}

function resolveLocalAsset(baseDirectory, relativePath, label) {
  if (typeof relativePath !== "string" || !relativePath.trim() ||
      relativePath.startsWith("/") || relativePath.includes("\\") || /[?#]/.test(relativePath) ||
      /^[a-z][a-z\d+.-]*:/i.test(relativePath)) {
    throw new TypeError(`${label} must be a clean relative asset path`);
  }
  let decoded;
  try { decoded = decodeURIComponent(relativePath); }
  catch { throw new TypeError(`${label} contains invalid URL encoding`); }
  if (decoded.startsWith("/") || decoded.includes("\\") || /[?#]/.test(decoded)) {
    throw new TypeError(`${label} must be a clean relative asset path`);
  }
  const resolved = path.resolve(baseDirectory, decoded);
  if (!resolved.startsWith(`${baseDirectory}${path.sep}`)) {
    throw new TypeError(`${label} escapes its publishing directory`);
  }
  return resolved;
}

function validateLinks(links, manifest, label) {
  if (!isRecord(links) || links.version !== 1 || !isRecord(links.networks)) {
    throw new TypeError(`${label} must publish version 1 network bindings`);
  }
  const networkNames = new Set(manifest.networks.map((entry) => entry.name));
  for (const name of Object.keys(links.networks)) {
    if (!networkNames.has(name)) throw new TypeError(`${label} binds unknown network "${name}"`);
    if (!isRecord(links.networks[name])) throw new TypeError(`${label} bindings for "${name}" must be an object`);
    for (const [reference, target] of Object.entries(links.networks[name])) {
      if (!isHttpUrl(reference) || !isHttpUrl(target)) {
        throw new TypeError(`${label} contains a non-HTTP peer binding in "${name}"`);
      }
    }
  }
  return links.networks;
}

/** Validate every published network and its exact peer bindings under public/. */
export async function validatePublication(publicDirectory) {
  const root = path.resolve(publicDirectory);
  const manifestFiles = await findManifests(root);
  if (!manifestFiles.length) throw new Error(`No agent-manifest.json files found under ${root}`);
  const report = [];

  for (const manifestFile of manifestFiles) {
    const directory = path.dirname(manifestFile);
    const label = path.relative(root, manifestFile) || "agent-manifest.json";
    const rawManifest = await readJson(manifestFile, label);
    // The reference runtime's action bridge uses a deliberately smaller local
    // manifest: it identifies its owning network and its same-origin module.
    if (isRecord(rawManifest) && Array.isArray(rawManifest.networks) &&
        rawManifest.networks.length === 1 && typeof rawManifest.networks[0]?.name === "string" &&
        !Object.hasOwn(rawManifest.networks[0], "hocon") && rawManifest.actions) {
      if (rawManifest.actions.version !== 1 || typeof rawManifest.actions.module !== "string") {
        throw new TypeError(`${label} has an invalid action bridge manifest`);
      }
      const moduleFile = resolveLocalAsset(directory, rawManifest.actions.module, `${label} bridge module`);
      await readFile(moduleFile);
      report.push({ manifest: label, kind: "action-bridge", networks: [], bridgeAssets: [path.relative(root, moduleFile)] });
      continue;
    }

    const manifest = validateManifest(rawManifest);
    if (manifest.peer_policy !== undefined &&
        (!isRecord(manifest.peer_policy) || !["open", "closed"].includes(manifest.peer_policy.mode))) {
      throw new TypeError(`${label} peer_policy.mode must be open or closed`);
    }
    const allowedPeers = new Set((manifest.allowed_peers || []).map((origin) => {
      if (!isHttpUrl(origin)) throw new TypeError(`${label} allowed_peers contains an invalid origin`);
      const url = new URL(origin);
      if (url.origin !== origin) throw new TypeError(`${label} allowed_peers entries must be exact origins`);
      return origin;
    }));
    const linksFile = path.join(directory, "links.json");
    const links = validateLinks(await readJson(linksFile, `${label} links.json`), manifest, `${label} links.json`);
    const networks = [];

    for (const entry of manifest.networks) {
      const artifactFile = resolveLocalAsset(directory, entry.hocon, `${label} network ${entry.name}`);
      const network = validateNetwork(await readJson(artifactFile, `${label} network ${entry.name}`), entry.front_man);
      const bindings = links[entry.name] || {};
      const peers = new Set();

      for (const agent of network.tools) {
        for (const reference of Array.isArray(agent.tools) ? agent.tools : []) {
          if (typeof reference !== "string" || !/^https?:\/\//i.test(reference)) continue;
          if (!Object.hasOwn(bindings, reference)) {
            throw new Error(`${label} network "${entry.name}" has an unbound peer reference: ${reference}`);
          }
          const peer = new URL(bindings[reference]);
          peers.add(peer.origin);
        }
      }

      if (manifest.peer_policy?.mode === "closed") {
        for (const peer of peers) if (!allowedPeers.has(peer)) {
          throw new Error(`${label} network "${entry.name}" references ${peer}, which is not in allowed_peers`);
        }
      }

      const actionAssets = [];
      if (manifest.actions) {
        for (const asset of [manifest.actions.module, ...(manifest.actions.modules || []), manifest.actions.bridge, manifest.actions.catalog].filter(Boolean)) {
          const file = resolveLocalAsset(directory, asset, `${label} action asset`);
          await readFile(file);
          actionAssets.push(path.relative(root, file));
        }
      }

      networks.push({
        name: entry.name,
        frontMan: entry.front_man,
        artifact: path.relative(root, artifactFile),
        peerOrigins: [...peers].sort(),
        actionAssets,
      });
    }

    report.push({ manifest: label, networks });
  }

  return {
    manifests: report.length,
    networks: report.reduce((sum, item) => sum + item.networks.length, 0),
    bridges: report.filter((item) => item.kind === "action-bridge").length,
    publications: report,
  };
}
