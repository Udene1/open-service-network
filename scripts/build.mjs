import { cp, mkdir, rm } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const repositoryRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

export async function buildStaticSite({
  root = repositoryRoot,
  outputDirectory = path.join(root, "dist"),
} = {}) {
  const sourceRoot = path.resolve(root);
  const outputRoot = path.resolve(outputDirectory);
  if (outputRoot === sourceRoot || !outputRoot.startsWith(sourceRoot + path.sep)) {
    throw new TypeError("Build output must be a child directory of the repository root.");
  }

  await rm(outputRoot, { recursive: true, force: true });
  await mkdir(outputRoot, { recursive: true });
  await cp(path.join(sourceRoot, "public"), outputRoot, { recursive: true });
  await cp(path.join(sourceRoot, "src"), path.join(outputRoot, "src"), { recursive: true });

  return {
    outputDirectory: outputRoot,
    entrypoint: path.join(outputRoot, "index.html"),
    protocolModule: path.join(outputRoot, "src", "protocol.js"),
    worker: path.join(outputRoot, "runtime", "sandbox-worker.js"),
  };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    const result = await buildStaticSite();
    console.log(`Built static site in ${result.outputDirectory}`);
  } catch (error) {
    console.error(`Static build failed: ${error.message}`);
    process.exitCode = 1;
  }
}
