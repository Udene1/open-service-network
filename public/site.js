const status = document.querySelector("#assistant-status");

async function startAssistant() {
  try {
    const { boot } = await import("./runtime/index.js");
    const siteBase = new URL("./", import.meta.url).href;
    const mounted = await boot("#agent-app", {
      originUrl: siteBase,
      sandboxWorkerUrl: new URL("./runtime/sandbox-worker.js", import.meta.url).href,
    });
    const engine = mounted.engine;
    const needsKey = !engine.mockLLM && !engine.publisherFundedLLM &&
      (!engine.byokKey || engine.byokKey === "demo");
    status.textContent = needsKey
      ? "Runtime ready. Add your own model provider key in AI model settings to start."
      : "Agent network ready.";
    const greeting = document.querySelector("#ns-msgs .ns-msg.bot");
    if (greeting) {
      greeting.textContent = "Welcome to Open Service Network. Tell me what kind of service you are looking for. I will use published provider networks and report only information their agents can verify.";
    }
    return mounted;
  } catch (error) {
    status.textContent = "The agent runtime could not start. The network explorer remains available.";
    console.error("Open Service Network runtime failed to start", error);
    return null;
  }
}

if (typeof window !== "undefined") startAssistant();
