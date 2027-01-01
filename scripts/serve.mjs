import http from "node:http";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const publicRoot = path.join(root, "public");
const types = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".mjs": "text/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml",
  ".txt": "text/plain; charset=utf-8",
};

export function resolveRequestPath(urlPath) {
  const pathname = decodeURIComponent(new URL(urlPath, "http://localhost").pathname);
  const relative = pathname === "/" ? "index.html" : pathname.replace(/^\/+/, "");
  const isSource = relative.startsWith("src/");
  const base = isSource ? path.join(root, "src") : publicRoot;
  const file = path.resolve(base, isSource ? relative.slice(4) : relative);
  if (file !== base && !file.startsWith(base + path.sep)) {
    throw new Error("Path is outside the served directory");
  }
  return file;
}

export function createStaticServer() {
  return http.createServer(async (request, response) => {
    response.setHeader("x-content-type-options", "nosniff");
    response.setHeader("referrer-policy", "no-referrer");
    response.setHeader("cross-origin-resource-policy", "cross-origin");
    response.setHeader("access-control-allow-origin", "*");
    response.setHeader("access-control-allow-methods", "GET, HEAD, OPTIONS");
    response.setHeader("access-control-allow-headers", "Content-Type");
    response.setHeader("cache-control", "no-store");

    if (request.method === "OPTIONS") {
      response.writeHead(204);
      response.end();
      return;
    }
    if (request.method !== "GET" && request.method !== "HEAD") {
      response.writeHead(405, { allow: "GET, HEAD, OPTIONS" });
      response.end("Method not allowed");
      return;
    }

    try {
      const file = resolveRequestPath(request.url ?? "/");
      const body = await readFile(file);
      // sandbox-worker.js refuses to run coded tools without this policy.
      if (new URL(request.url, "http://127.0.0.1").pathname === "/runtime/sandbox-worker.js") {
        response.setHeader("content-security-policy", "default-src 'none'; script-src blob:; connect-src 'none'; worker-src 'none'");
      }
      response.writeHead(200, {
        "content-type": types[path.extname(file)] ?? "application/octet-stream",
        "content-length": body.length,
      });
      response.end(request.method === "HEAD" ? undefined : body);
    } catch (error) {
      const status = error?.code === "ENOENT" ? 404 : 400;
      response.writeHead(status, { "content-type": "text/plain; charset=utf-8" });
      response.end(status === 404 ? "Not found" : "Invalid request path");
    }
  });
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const port = Number(process.env.PORT ?? 4173);
  const server = createStaticServer();
  server.listen(port, "127.0.0.1", () => {
    process.stdout.write(`Open Service Network: http://localhost:${port}\n`);
  });
}
