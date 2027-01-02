import { createServer } from "node:http";
import { mkdir } from "node:fs/promises";
import { chromium } from "playwright";
import { publishedOfferings } from "./provider-offerings.mjs";

const DIRECTORY_URL = process.env.OSN_DIRECTORY_URL || "https://open-service-network-udenes-projects-8089646b.vercel.app";
const PROVIDER_URL = process.env.OSN_PROVIDER_URL || "https://open-service-network-provider-udenes-projects-8089646b.vercel.app";
const PROVIDER_NETWORK = new URL("/provider_profile", PROVIDER_URL).href;
const BRIDGE_URL = new URL("/bridge/action-bridge.html", PROVIDER_URL).href;
const EXPECTED_ORIGIN = new URL(DIRECTORY_URL).origin;

function assert(condition, message) {
  if (!condition) throw new Error(message);
}

async function main() {
  const browser = await chromium.launch({ headless: true });
  const evidence = { directory: EXPECTED_ORIGIN, provider: new URL(PROVIDER_URL).origin, checks: [] };
  const page = await browser.newPage({ viewport: { width: 1440, height: 1000 } });
  const consoleErrors = [];
  page.on("pageerror", error => consoleErrors.push(error.message));
  page.on("console", message => { if (message.type() === "error") consoleErrors.push(message.text()); });

  // Use the runtime's built-in deterministic browser mock for a real agent turn.
  // This exercises orchestration and the peer bridge without a visitor API key.
  await page.route("**/agent-manifest.json", async route => {
    const response = await route.fetch();
    if (new URL(route.request().url()).origin !== EXPECTED_ORIGIN) {
      await route.fulfill({ response });
      return;
    }
    const manifest = await response.json();
    manifest.llm_router = {
      ...(manifest.llm_router || {}),
      base_url: "browser://mock",
      mock: true,
    };
    const headers = { ...response.headers() };
    delete headers["content-length"];
    delete headers["content-encoding"];
    await route.fulfill({
      status: response.status(),
      headers,
      body: JSON.stringify(manifest),
    });
  });

  try {
    await page.goto(DIRECTORY_URL, { waitUntil: "networkidle", timeout: 45000 });
    await page.waitForFunction(
      () => window.__nsweb?.engine?.top?.network?.name === "service_directory",
      null,
      { timeout: 30000 },
    );
    const runtime = await page.evaluate(() => ({
      networkName: window.__nsweb.engine.top.network.name,
      frontMan: window.__nsweb.engine.top.network.findFrontMan(),
      status: document.querySelector("#assistant-status")?.textContent || "",
    }));
    assert(runtime.networkName === "service_directory", "Hosted assistant did not load the published directory network.");
    assert(runtime.frontMan === "service_directory_agent", "Hosted assistant loaded an unexpected front agent.");
    assert(/Runtime ready|Agent network ready/.test(runtime.status), "Hosted assistant did not report runtime readiness.");
    evidence.checks.push({ name: "hosted-assistant-runtime", ...runtime });

    const mockTurn = await page.evaluate(async () => {
      const engine = window.__nsweb.engine;
      engine.onConsent = async () => "allow";
      const result = await engine.runTurn(
        "What services does BrightGrid publish? Are pricing and availability published?",
      );
      return { text: result.text };
    });
    for (const expected of ["Payment integration", "Backend API development", "Systems integration"]) {
      assert(mockTurn.text.includes(expected), `Mock agent turn did not return published offering: ${expected}`);
    }
    assert(/Not published/.test(mockTurn.text), "Mock agent turn did not preserve unpublished catalog constraints.");
    evidence.checks.push({ name: "mock-model-agent-turn", status: "completed", answer: mockTurn.text });

    const declined = await page.evaluate(async ({ providerNetwork }) => {
      const { resolvePeer } = await import("/src/peer.js");
      let fetches = 0;
      const result = await resolvePeer(providerNetwork, {
        consent: async () => false,
        fetchImpl: (...args) => { fetches++; return fetch(...args); },
      });
      return { status: result.status, fetches };
    }, { providerNetwork: PROVIDER_NETWORK });
    assert(declined.status === "declined", "Peer decline was not respected.");
    assert(declined.fetches === 0, "Provider was contacted before consent.");
    evidence.checks.push({ name: "decline-before-contact", ...declined });

    const resolved = await page.evaluate(async ({ providerNetwork }) => {
      const { resolvePeer } = await import("/src/peer.js");
      const prompts = [];
      const result = await resolvePeer(providerNetwork, {
        consent: async info => { prompts.push({ origin: info.origin, purpose: info.purpose }); return true; },
      });
      return {
        status: result.status,
        networkName: result.networkName,
        frontMan: result.frontMan,
        providerOrigin: result.origin,
        promptCount: prompts.length,
        description: result.network.tools.find(tool => tool.name === result.frontMan)?.function?.description,
      };
    }, { providerNetwork: PROVIDER_NETWORK });
    assert(resolved.status === "resolved", "Peer did not resolve after consent.");
    assert(resolved.networkName === "provider_profile", "Unexpected provider network name.");
    assert(resolved.providerOrigin === new URL(PROVIDER_URL).origin, "Resolved provider origin mismatch.");
    assert(resolved.promptCount >= 1, "Expected explicit consent prompt.");
    evidence.checks.push({ name: "consented-peer-resolution", ...resolved });

    const bridgeResult = await page.evaluate(async ({ bridgeUrl }) => {
      const { ActionBridgeClient } = await import("/runtime/action-transport.js");
      const client = new ActionBridgeClient(bridgeUrl, "BrightGrid Services Demo");
      try {
        await client.connect(false);
        const catalog = await client.request("catalog");
        if (!Array.isArray(catalog)) throw new Error("Bridge catalog is not an array.");
        const action = catalog.find(item => item.name === "get_provider_catalog");
        if (!action) throw new Error("Provider catalog action was not exposed to directory origin.");
        const result = await client.request("execute", {
          name: action.name,
          args: {},
          requestId: "osn-hosted-browser-catalog-check",
          slyData: {},
        });
        return { actionName: action.name, effect: action.effect, result };
      } finally { client.dispose(); }
    }, { bridgeUrl: BRIDGE_URL });
    assert(bridgeResult.actionName === "get_provider_catalog", "Unexpected remote action.");
    assert(bridgeResult.result?.provider?.id === "brightgrid-demo", "Bridge returned unexpected provider data.");
    assert(publishedOfferings(bridgeResult.result).length >= 1, "Provider services or capabilities missing.");
    evidence.checks.push({ name: "cross-origin-message-channel-catalog", ...bridgeResult });

    const unrelatedServer = createServer((_request, response) => {
      response.writeHead(200, { "content-type": "text/html; charset=utf-8" });
      response.end("<!doctype html><title>Untrusted caller</title><main>Untrusted origin test</main>");
    });
    await new Promise(resolve => unrelatedServer.listen(0, "127.0.0.1", resolve));
    const address = unrelatedServer.address();
    const unrelatedPage = await browser.newPage();
    try {
      await unrelatedPage.goto(`http://127.0.0.1:${address.port}/`);
      const deniedCatalog = await unrelatedPage.evaluate(async ({ bridgeUrl }) => {
        const frame = document.createElement("iframe");
        frame.hidden = true;
        frame.title = "Untrusted origin bridge test";
        frame.sandbox = "allow-scripts allow-same-origin";
        frame.src = bridgeUrl;
        document.body.append(frame);
        const catalog = await new Promise((resolve, reject) => {
          const timeout = setTimeout(() => reject(new Error("Untrusted-origin bridge handshake timed out.")), 12000);
          const receive = event => {
            if (event.source !== frame.contentWindow || event.origin !== new URL(bridgeUrl).origin || event.data?.protocol !== "nsdeploy-actions-v1" || event.data?.type !== "ready") return;
            window.removeEventListener("message", receive);
            const channel = new MessageChannel();
            channel.port1.onmessage = ({ data }) => {
              clearTimeout(timeout);
              resolve(data.value);
            };
            frame.contentWindow.postMessage({ protocol: "nsdeploy-actions-v1", type: "connect" }, event.origin, [channel.port2]);
            channel.port1.postMessage({ id: 1, type: "catalog" });
          };
          window.addEventListener("message", receive);
        });
        frame.remove();
        return catalog;
      }, { bridgeUrl: BRIDGE_URL });
      assert(Array.isArray(deniedCatalog) && deniedCatalog.length === 0, "Unrelated origin received provider actions.");
      evidence.checks.push({ name: "untrusted-origin-rejected", exposedActions: deniedCatalog.length });
    } finally {
      await unrelatedPage.close();
      await new Promise(resolve => unrelatedServer.close(resolve));
    }

    assert(consoleErrors.length === 0, `Browser console errors: ${consoleErrors.join(" | ")}`);
    evidence.checks.push({ name: "browser-console", errors: consoleErrors.length });
    await mkdir("artifacts", { recursive: true });
    await page.screenshot({ path: "artifacts/osn-hosted-browser-proof.png", fullPage: true });
    console.log(JSON.stringify({ status: "PASS", ...evidence }, null, 2));
  } finally {
    await browser.close();
  }
}

main().catch(error => {
  console.error(`Hosted browser proof failed: ${error.stack || error.message}`);
  process.exitCode = 1;
});
