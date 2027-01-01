import { validateManifest, validateNetwork, parseJsonArtifact } from "../src/protocol.js";

const requiredWorkerCsp = "default-src 'none'; script-src blob:; connect-src 'none'; worker-src 'none'";

function requiredEnv(name) {
  const value = process.env[name]?.trim();
  if (!value) throw new Error(`Set ${name} before running the deployment smoke test.`);
  return value;
}

async function fetchJson(url, label) {
  const response = await fetch(url, {
    method: "GET",
    redirect: "error",
    credentials: "omit",
    cache: "no-store",
    headers: { accept: "application/json" },
  });
  if (!response.ok) throw new Error(`${label} returned HTTP ${response.status}: ${url}`);
  const text = await response.text();
  return { response, value: parseJsonArtifact(text, label) };
}

function assertCors(response, expectedOrigin, label) {
  const actual = response.headers.get("access-control-allow-origin");
  if (actual !== expectedOrigin) {
    throw new Error(`${label} CORS mismatch: expected ${expectedOrigin}, received ${actual ?? "no ACAO header"}`);
  }
}

async function main() {
  const directoryUrl = new URL(requiredEnv("OSN_DIRECTORY_URL"));
  const providerOrigin = new URL(requiredEnv("OSN_PROVIDER_URL")).origin;
  if (!["https:", "http:"].includes(directoryUrl.protocol) || !["https:", "http:"].includes(new URL(providerOrigin).protocol)) {
    throw new Error("Deployment URLs must use HTTP(S).");
  }
  if (directoryUrl.username || directoryUrl.password) throw new Error("Directory URL must not contain credentials.");
  const directoryOrigin = directoryUrl.origin;
  const directoryBase = new URL("/", directoryOrigin);

  const { value: rawDirectoryManifest } = await fetchJson(new URL("agent-manifest.json", directoryBase), "Directory manifest");
  const directoryManifest = validateManifest(rawDirectoryManifest);
  if (!directoryManifest.allowed_peers?.includes(providerOrigin)) {
    throw new Error(`Directory manifest does not allow the provider origin ${providerOrigin}.`);
  }
  const directoryEntry = directoryManifest.networks[0];
  const { value: rawDirectoryNetwork } = await fetchJson(new URL(directoryEntry.hocon, directoryBase), "Directory network");
  const directoryNetwork = validateNetwork(rawDirectoryNetwork, directoryEntry.front_man);
  const directoryAgent = directoryNetwork.tools.find(tool => tool.name === directoryEntry.front_man);
  const providerNetworkUrl = directoryAgent?.tools?.find(tool => {
    try { return new URL(tool).origin === providerOrigin; } catch { return false; }
  });
  if (!providerNetworkUrl) throw new Error("Directory front agent does not link to the configured provider origin.");
  const providerNetworkName = new URL(providerNetworkUrl).pathname.split("/").filter(Boolean).at(-1);
  if (!providerNetworkName) throw new Error("Provider network URL must end in a network name.");

  const { response: providerManifestResponse, value: rawProviderManifest } = await fetchJson(
    new URL("agent-manifest.json", new URL("/", providerOrigin)),
    "Provider manifest",
  );
  assertCors(providerManifestResponse, directoryOrigin, "Provider manifest");
  const providerManifest = validateManifest(rawProviderManifest);
  const providerEntry = providerManifest.networks.find(item => item.name === providerNetworkName);
  if (!providerEntry) throw new Error(`Provider does not publish network ${providerNetworkName}.`);

  const { response: providerNetworkResponse, value: rawProviderNetwork } = await fetchJson(
    new URL(providerEntry.hocon, new URL("/", providerOrigin)),
    "Provider network",
  );
  assertCors(providerNetworkResponse, directoryOrigin, "Provider network");
  validateNetwork(rawProviderNetwork, providerEntry.front_man);

  const bridgePageUrl = new URL(providerManifest.actions.bridge, new URL("/", providerOrigin));
  const bridgePageResponse = await fetch(bridgePageUrl, { redirect: "error", credentials: "omit", cache: "no-store" });
  if (!bridgePageResponse.ok) throw new Error(`Provider action bridge returned HTTP ${bridgePageResponse.status}.`);
  assertCors(bridgePageResponse, directoryOrigin, "Provider action bridge");
  const bridgeHtml = await bridgePageResponse.text();
  const scriptMatch = /<script\\b[^>]*\\bsrc=["']([^"']+)["']/i.exec(bridgeHtml);
  if (!scriptMatch) throw new Error("Provider action bridge has no runtime script.");
  const bridgeRuntimeUrl = new URL(scriptMatch[1], bridgePageUrl);
  if (bridgeRuntimeUrl.origin !== providerOrigin) throw new Error("Provider action bridge runtime must stay on the provider origin.");
  const bridgeRuntimeResponse = await fetch(bridgeRuntimeUrl, { redirect: "error", credentials: "omit", cache: "no-store" });
  if (!bridgeRuntimeResponse.ok) throw new Error(`Provider action bridge runtime returned HTTP ${bridgeRuntimeResponse.status}.`);
  assertCors(bridgeRuntimeResponse, directoryOrigin, "Provider action bridge runtime");

  const bridgeManifestUrl = new URL("agent-manifest.json", new URL("./", bridgePageUrl));
  const { response: bridgeManifestResponse, value: rawBridgeManifest } = await fetchJson(bridgeManifestUrl, "Provider bridge manifest");
  assertCors(bridgeManifestResponse, directoryOrigin, "Provider bridge manifest");
  const bridgeManifest = rawBridgeManifest;
  const bridgeModulePath = bridgeManifest.actions?.module;
  if (!bridgeModulePath) throw new Error("Provider bridge manifest has no action module.");
  const bridgeModuleUrl = new URL(bridgeModulePath, new URL("./", bridgeManifestUrl));
  const bridgeModuleResponse = await fetch(bridgeModuleUrl, { redirect: "error", credentials: "omit", cache: "no-store" });
  if (!bridgeModuleResponse.ok) throw new Error(`Provider bridge module returned HTTP ${bridgeModuleResponse.status}.`);
  assertCors(bridgeModuleResponse, directoryOrigin, "Provider bridge module");
  const bridgeSource = await bridgeModuleResponse.text();
  if (!bridgeSource.includes(JSON.stringify(directoryOrigin))) {
    throw new Error("Provider bridge module does not contain the exact directory caller origin.");
  }

  const workerResponse = await fetch(new URL("runtime/sandbox-worker.js", directoryBase), {
    redirect: "error",
    credentials: "omit",
    cache: "no-store",
  });
  if (!workerResponse.ok) throw new Error(`Directory sandbox worker returned HTTP ${workerResponse.status}.`);
  const workerCsp = workerResponse.headers.get("content-security-policy");
  if (workerCsp !== requiredWorkerCsp) {
    throw new Error(`Directory sandbox worker CSP mismatch: ${workerCsp ?? "no CSP header"}`);
  }

  console.log("Deployment smoke test passed.");
  console.log(`Directory: ${directoryOrigin}`);
  console.log(`Provider:  ${providerOrigin}`);
  console.log(`Network:   ${providerNetworkName}`);
  console.log("Verified directory publication, peer allowlist/link, provider artifacts, CORS, exact bridge caller origin, and worker CSP.");
}

main().catch(error => {
  console.error(`Deployment smoke test failed: ${error.message}`);
  process.exitCode = 1;
});
