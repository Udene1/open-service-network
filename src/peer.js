import { parseJsonArtifact, validateManifest, validateNetwork } from "./protocol.js";

const DEFAULT_MAX_ARTIFACT_BYTES = 2 * 1024 * 1024;

function isLocalHostname(hostname) {
  return hostname === "localhost" || hostname === "127.0.0.1" || hostname === "[::1]";
}

function normalizeNetworkUrl(value) {
  const url = new URL(value);
  if (url.protocol !== "https:" && !(url.protocol === "http:" && isLocalHostname(url.hostname))) {
    throw new TypeError("Peer networks must use HTTPS outside local development");
  }
  if (url.username || url.password) throw new TypeError("Peer URLs must not contain credentials");
  const segments = url.pathname.split("/").filter(Boolean);
  const encodedName = segments.at(-1);
  if (!encodedName) throw new TypeError("Peer URL must end with an exact network name");
  let name;
  try {
    name = decodeURIComponent(encodedName);
  } catch {
    throw new TypeError("Peer network name contains invalid URL encoding");
  }
  if (!name || name === "." || name === ".." || name.includes("/") || name.includes("\\\\")) {
    throw new TypeError("Peer URL must end with one valid network-name segment");
  }
  url.pathname = url.pathname.slice(0, url.pathname.lastIndexOf(encodedName));
  url.search = "";
  url.hash = "";
  return { baseUrl: url.href, name };
}

function resolveArtifactUrl(baseUrl, artifact) {
  if (typeof artifact !== "string" || artifact.trim() === "") {
    throw new TypeError("Peer manifest artifact path must be a non-empty string");
  }
  const url = new URL(artifact, baseUrl);
  if (url.protocol !== "https:" && !(url.protocol === "http:" && isLocalHostname(url.hostname))) {
    throw new TypeError("Network artifacts must use HTTPS outside local development");
  }
  if (url.username || url.password) throw new TypeError("Network artifact URLs must not contain credentials");
  return url.href;
}

async function readBoundedText(response, label, maxBytes) {
  const declaredLength = Number(response.headers?.get?.("content-length"));
  if (Number.isFinite(declaredLength) && declaredLength > maxBytes) {
    throw new Error(`${label} exceeds the ${maxBytes}-byte limit`);
  }
  const text = await response.text();
  const actualLength = new TextEncoder().encode(text).byteLength;
  if (actualLength > maxBytes) {
    throw new Error(`${label} exceeds the ${maxBytes}-byte limit`);
  }
  return text;
}

/**
 * Resolve a peer only after an explicit caller-supplied consent decision.
 * Fetch is injected for deterministic tests and browser use. Redirects and cookies
 * are disabled, and public artifacts are bounded before JSON parsing.
 */
export async function resolvePeer(networkUrl, {
  consent,
  fetchImpl = globalThis.fetch,
  signal,
  maxArtifactBytes = DEFAULT_MAX_ARTIFACT_BYTES,
} = {}) {
  if (typeof consent !== "function") throw new TypeError("A consent callback is required");
  if (typeof fetchImpl !== "function") throw new TypeError("A Fetch API implementation is required");
  if (!Number.isSafeInteger(maxArtifactBytes) || maxArtifactBytes < 1024) {
    throw new TypeError("maxArtifactBytes must be a safe integer of at least 1024");
  }

  const target = normalizeNetworkUrl(networkUrl);
  const targetOrigin = new URL(target.baseUrl).origin;
  const approved = await consent({
    origin: targetOrigin,
    network: target.name,
    networkUrl,
    purpose: "Load a public agent manifest and network definition",
  });
  if (approved !== true) {
    return { status: "declined", network: target.name, origin: targetOrigin, requestSent: false };
  }

  const requestOptions = {
    method: "GET",
    signal,
    redirect: "error",
    credentials: "omit",
    cache: "no-store",
    headers: { accept: "application/json" },
  };
  const manifestUrl = new URL("agent-manifest.json", target.baseUrl).href;
  const manifestResponse = await fetchImpl(manifestUrl, requestOptions);
  if (!manifestResponse.ok) {
    throw new Error(`Peer manifest request failed with HTTP ${manifestResponse.status}`);
  }
  const manifest = validateManifest(parseJsonArtifact(
    await readBoundedText(manifestResponse, "Peer manifest", maxArtifactBytes),
    "Peer manifest",
  ));
  const entry = manifest.networks.find((item) => item.name === target.name);
  if (!entry) throw new Error(`Peer does not publish the exact network "${target.name}"`);

  const artifactUrl = resolveArtifactUrl(target.baseUrl, entry.hocon);
  const artifactOrigin = new URL(artifactUrl).origin;
  if (artifactOrigin !== targetOrigin) {
    const artifactApproved = await consent({
      origin: artifactOrigin,
      network: target.name,
      networkUrl: artifactUrl,
      purpose: "Fetch the network definition published by the peer manifest",
    });
    if (artifactApproved !== true) {
      return { status: "declined", network: target.name, origin: artifactOrigin, requestSent: true };
    }
  }
  const networkResponse = await fetchImpl(artifactUrl, requestOptions);
  if (!networkResponse.ok) {
    throw new Error(`Peer network request failed with HTTP ${networkResponse.status}`);
  }
  const network = validateNetwork(
    parseJsonArtifact(
      await readBoundedText(networkResponse, "Peer network", maxArtifactBytes),
      "Peer network",
    ),
    entry.front_man,
  );

  return {
    status: "resolved",
    origin: targetOrigin,
    networkName: entry.name,
    frontMan: entry.front_man,
    network,
    manifest,
    manifestUrl,
    artifactUrl,
  };
}
