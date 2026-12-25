import { readFile } from "node:fs/promises";
import { createServer } from "node:http";
import type { AddressInfo } from "node:net";
import { extname, join, normalize } from "node:path";

const TYPES: Record<string, string> = {
  ".html": "text/html",
  ".js": "text/javascript",
  ".css": "text/css",
  ".json": "application/json",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".wasm": "application/wasm",
  ".webmanifest": "application/manifest+json",
};

const CONFIG = "/staticwebapp.config.json";

/** Serves the production build with the same headers as Azure. Can be stopped for real, and can pretend a new version was deployed. */
export async function startServer() {
  let version = 1;
  const { globalHeaders } = JSON.parse(await readFile(join("dist", CONFIG), "utf8"));
  const server = createServer(async (request, response) => {
    const path = normalize(new URL(request.url ?? "/", "http://localhost").pathname);
    const file = extname(path) ? path : "/index.html";
    try {
      if (file === CONFIG) throw new Error("Azure keeps this file to itself");
      let body: Buffer | string = await readFile(join("dist", file));
      // Any change to this file makes the browser install a new version.
      if (file === "/sw.js") body = `${body}\n// version ${version}`;
      response.writeHead(200, { ...globalHeaders, "content-type": TYPES[extname(file)] ?? "text/plain" });
      response.end(body);
    } catch {
      response.writeHead(404).end();
    }
  });
  await new Promise<void>((resolve) => server.listen(0, "localhost", resolve));
  return {
    url: `http://localhost:${(server.address() as AddressInfo).port}`,
    deployNewVersion: () => version++,
    stop: () =>
      new Promise<void>((resolve) => {
        server.close(() => resolve());
        server.closeAllConnections();
      }),
  };
}
