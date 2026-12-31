import path from "node:path";
import { fileURLToPath } from "node:url";
import { validatePublication } from "../src/publication.js";

const repositoryRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const publicDirectory = path.resolve(process.argv[2] || path.join(repositoryRoot, "public"));

try {
  const report = await validatePublication(publicDirectory);
  console.log(`Publication valid: ${report.manifests} manifest(s), ${report.networks} network(s), ${report.bridges} action bridge(s).`);
  for (const publication of report.publications) {
    console.log(`- ${publication.manifest}${publication.kind ? ` (${publication.kind})` : ""}`);
    for (const asset of publication.bridgeAssets || []) console.log(`  bridge module: ${asset}`);
    for (const network of publication.networks) {
      console.log(`  ${network.name}: ${network.artifact}; ${network.peerOrigins.length} peer origin(s); ${network.actionAssets.length} action asset(s)`);
    }
  }
} catch (error) {
  console.error(`Publication invalid: ${error.message}`);
  process.exitCode = 1;
}
