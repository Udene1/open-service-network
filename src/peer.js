import { parseJsonArtifact, validateManifest, validateNetwork } from "./protocol.js";

function normalizeNetworkUrl(value) {
  const url = new URL(value);
  if (url.protocol !== "https:" && url.hostname !== "localhost" &&
      url.hostname !== "127.0.0.1" && url.hostname !== "[::1]") {
    throw new TypeError("Peer networks must use HTTPS outside local development");
  }
  if (url.username || url.password) throw new TypeError("Peer URLs must not contain credentials");
  const name = url.pathname.split("/").filter(Boolean).at(-1);
  if (!name) throw new TypeError("Peer URL must end with an exact network name");
  url.pathname = url.pathname.slice(0, url.pathname.lastIndexOf(name));
  url.search = "";
  url.hash = "";
  return { baseUrl: url.href, name };
}

function resolveArtifactUrl(baseUrl, artifact) {
  const url = new URL(artifact, baseUrl);
  if (url.protocol !== "https:" && url.hostname !== "localhost" &&
      url.hostname !== "127.0.0.1" && url.hostname !== "[::1]") {
    throw new TypeError("Network artifacts must use HTTPS outside local development");
  }
  return url.href;
}

/**
 * Resolve a peer only after an explicit caller-supplied consent decision.
 * Fetch is intentionally injected for deterministic tests and browser use.
 */
export async function resolvePeer(networkUrl, {
  consent,
  fetchImpl = globalThis.fetch,
  signal,
} = {}) {
  if (typeof consent !== "function") throw new TypeError("A consent callback is required");
  if (typeof fetchImpl !== "function") throw new TypeError("A Fetch API implementation is required");

  const target = normalizeNetworkUrl(networkUrl);
  const approved = await consent({
    origin: new URL(target.baseUrl).origin,
    network: target.name,
    networkUrl,
  });
  if (approved !== true) {
    return { status: "declined", network: target.name, origin: new URL(target.baseUrl).origin };
  }

  const manifestUrl = new URL("agent-manifest.json", target.baseUrl).href;
  const manifestResponse = await fetchImpl(manifestUrl, { method: "GET", signal, redirect: "error" });
  if (!manifestResponse.ok) {
    throw new Error(`Peer manifest request failed with HTTP ${manifestResponse.status}`);
  }
  const manifest = validateManifest(parseJsonArtifact(await manifestResponse.text(), "Peer manifest"));
  const entry = manifest.networks.find((item) => item.name === target.name);
  if (!entry) throw new Error(`Peer does not publish the exact network "${target.name}"`);

  const artifactUrl = resolveArtifactUrl(target.baseUrl, entry.hocon);
  const artifactOrigin = new URL(artifactUrl).origin;
  if (artifactOrigin !== new URL(target.baseUrl).origin) {
    const artifactApproved = await consent({
      origin: artifactOrigin,
      network: target.name,
      networkUrl: artifactUrl,
      purpose: "Fetch the network definition published by the peer manifest",
    });
    if (artifactApproved !== true) {
      return { status: "declined", network: target.name, origin: artifactOrigin };
    }
  }
  const networkResponse = await fetchImpl(artifactUrl, { method: "GET", signal, redirect: "error" });
  if (!networkResponse.ok) {
    throw new Error(`Peer network request failed with HTTP ${networkResponse.status}`);
  }
  const network = validateNetwork(
    parseJsonArtifact(await networkResponse.text(), "Peer network"),
    entry.front_man,
  );

  return {
    status: "resolved",
    origin: new URL(target.baseUrl).origin,
    networkName: entry.name,
    frontMan: entry.front_man,
    network,
    manifest,
    manifestUrl,
    artifactUrl,
  };
}
