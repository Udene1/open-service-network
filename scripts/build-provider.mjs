import { cp, mkdir, rm } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const repositoryRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const providerSlug = "brightgrid-demo";

export async function buildProviderSite({
  root = repositoryRoot,
  outputDirectory = path.join(root, "dist-provider"),
  slug = providerSlug,
} = {}) {
  const sourceRoot = path.resolve(root);
  const outputRoot = path.resolve(outputDirectory);
  if (outputRoot === sourceRoot || !outputRoot.startsWith(sourceRoot + path.sep)) {
    throw new TypeError("Provider build output must be a child directory of the repository root.");
  }
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)) {
    throw new TypeError("Provider slug must be lowercase kebab-case.");
  }

  const providerRoot = path.join(sourceRoot, "public", "partners", slug);
  await rm(outputRoot, { recursive: true, force: true });
  await mkdir(outputRoot, { recursive: true });
  await cp(providerRoot, outputRoot, { recursive: true });
  await cp(path.join(sourceRoot, "public", "runtime"), path.join(outputRoot, "runtime"), { recursive: true });

  return {
    outputDirectory: outputRoot,
    entrypoint: path.join(outputRoot, "index.html"),
    manifest: path.join(outputRoot, "agent-manifest.json"),
    bridge: path.join(outputRoot, "bridge", "action-bridge.html"),
    runtime: path.join(outputRoot, "runtime", "action-bridge.js"),
  };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    const result = await buildProviderSite();
    console.log(`Built provider site in ${result.outputDirectory}`);
  } catch (error) {
    console.error(`Provider build failed: ${error.message}`);
    process.exitCode = 1;
  }
}
