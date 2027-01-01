import { validateManifest, validateNetwork, parseJsonArtifact } from "../src/protocol.js";
import { resolvePeer } from "../src/peer.js";

const byId = (id) => document.getElementById(id);

async function loadLocalNetwork() {
  const status = byId("network-status");
  try {
    const manifestResponse = await fetch("./agent-manifest.json");
    if (!manifestResponse.ok) throw new Error(`Manifest request failed: HTTP ${manifestResponse.status}`);
    const manifest = validateManifest(parseJsonArtifact(await manifestResponse.text(), "Manifest"));
    const entry = manifest.networks[0];
    const artifactUrl = new URL(entry.hocon, new URL("./", location.href));
    const networkResponse = await fetch(artifactUrl);
    if (!networkResponse.ok) throw new Error(`Network request failed: HTTP ${networkResponse.status}`);
    const network = validateNetwork(parseJsonArtifact(await networkResponse.text(), "Network"), entry.front_man);

    byId("network-name").textContent = entry.name.replaceAll("_", " ").replace(/\b\w/g, (letter) => letter.toUpperCase());
    byId("network-description").textContent = entry.description ?? network.metadata?.description ?? "Published agent network.";
    byId("front-agent").textContent = `Front agent: ${entry.front_man}`;
    byId("agent-count").textContent = `${network.tools.length} declared agent/tool entries`;
    status.textContent = "Validated";
    status.classList.add("good");
  } catch (error) {
    status.textContent = "Unavailable";
    status.classList.add("bad");
    byId("network-description").textContent = error.message;
  }
}

function askForPeerConsent({ origin, network, networkUrl }) {
  return new Promise((resolve) => {
    const result = byId("peer-result");
    const approved = window.confirm(
      `Fetch public network files from this peer?\n\nOrigin: ${origin}\nNetwork: ${network}\n\nThis diagnostic fetches and validates only the peer's public manifest and network definition; it does not execute the peer.`,
    );
    resolve(approved);
    if (!approved) result.textContent = "Connection declined. No request was sent to the peer.";
    else result.textContent = `Consent granted for ${networkUrl}. Resolving published artifacts…`;
  });
}

byId("peer-form").addEventListener("submit", async (event) => {
  event.preventDefault();
  const input = byId("peer-url");
  const result = byId("peer-result");
  const button = event.submitter;
  button.disabled = true;
  result.textContent = "Waiting for your decision…";
  try {
    const peer = await resolvePeer(input.value.trim(), { consent: askForPeerConsent });
    if (peer.status === "declined") {
      result.textContent = peer.requestSent
        ? `Connection declined. The public manifest was already fetched; nothing was requested from ${peer.origin}.`
        : "Connection declined. No request was sent to the peer.";
      return;
    }
    result.textContent = `Verified ${peer.networkName} from ${peer.origin}. Front agent: ${peer.frontMan}. ${peer.network.tools.length} declared entries loaded. Execution is not enabled yet.`;
  } catch (error) {
    result.textContent = `Peer resolution failed closed: ${error.message}`;
  } finally {
    button.disabled = false;
  }
});

loadLocalNetwork();
