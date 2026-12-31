import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { extname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { RequestError } from "./store.mjs";

const dist = fileURLToPath(new URL("./dist/", import.meta.url));
const types = { ".html": "text/html; charset=utf-8", ".js": "text/javascript", ".css": "text/css",
  ".svg": "image/svg+xml", ".woff2": "font/woff2" };

async function readJson(request) {
  if (request.headers["content-type"]?.split(";")[0] !== "application/json") {
    throw new RequestError(415, "Expected JSON.");
  }
  let length = 0;
  const chunks = [];
  for await (const chunk of request) {
    length += chunk.length;
    if (length > 1024 * 1024) throw new RequestError(413, "Draft too large.");
    chunks.push(chunk);
  }
  try {
    return JSON.parse(Buffer.concat(chunks).toString());
  } catch {
    throw new RequestError(400, "Invalid JSON.");
  }
}

export function studioServer(store, authorize) {
  return createServer(async (req, res) => {
    res.setHeader("Cache-Control", "no-store");
    res.setHeader("X-Content-Type-Options", "nosniff");
    res.setHeader("Content-Security-Policy", "default-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; font-src 'self' data:; frame-ancestors 'self'; base-uri 'none'");
    function json(data, status = 200) {
      res.writeHead(status, { "Content-Type": "application/json" });
      res.end(JSON.stringify(data));
    }
    try {
      const { host, origin } = req.headers;
      const port = req.socket.localPort;
      // Match the exact raw target once. A product token must never reach an editor route.
      const prefix = authorize ? "/app/api/connect/" : "/api/connect/";
      const target = req.url.startsWith(prefix) &&
        /^([a-z0-9-]+)\/(?:([1-9]\d*)\/([a-z.-]+)|manifest\.json)$/.exec(req.url.slice(prefix.length));
      // Figma's iframe has an opaque origin. No cookies or editor routes.
      const panel = authorize && origin === "null" && target &&
        [undefined, "manifest.json", "figma-library.json"].includes(target[3]);
      const preflight = panel && req.method === "OPTIONS" && !req.headers.authorization &&
        req.headers["access-control-request-method"] === "GET" &&
        req.headers["access-control-request-headers"]?.toLowerCase() === "authorization";
      const product = req.method === "GET" && target;
      if (!product && req.headers.authorization) throw new RequestError(401, "Use a token only for published files.");
      if (authorize) {
        if (await authorize(req, res, !!(product || preflight))) return;
        if (panel && (product || preflight)) {
          res.setHeader("Access-Control-Allow-Origin", "*");
          if (preflight) {
            res.setHeader("Access-Control-Allow-Methods", "GET");
            res.setHeader("Access-Control-Allow-Headers", "Authorization");
            return res.writeHead(204).end();
          }
        }
      } else if (![`localhost:${port}`, `127.0.0.1:${port}`].includes(host) || (origin && origin !== "http://" + host)) {
        throw new RequestError(403, "Use the local Studio address.");
      }
      if (product) {
        const [, id, revision, file = "manifest.json"] = product;
        const bytes = store.connections.read(id, req.headers.authorization, revision && Number(revision), file);
        res.writeHead(200, { "Content-Type": file === "tokens.css" ? "text/css" : "application/json" });
        return res.end(bytes);
      }
      // Keep the entire callback URL until the provider has verified it.
      const pathname = new URL(req.url, "http://" + host).pathname;
      const path = authorize ? pathname.slice("/app".length) : pathname;
      const connection = /^\/api\/projects\/([a-z0-9-]+)\/connections(?:\/([a-f0-9-]+))?$/.exec(path);
      if (connection) {
        const [, id, key] = connection;
        if (!key && req.method === "GET") return json(store.connections.info(id));
        if (req.headers["x-studio-write"] !== "1") throw new RequestError(403, "Manage connections from Studio.");
        if (!key && req.method === "POST") return json(store.connections.issue(id, await readJson(req)), 201);
        if (key && req.method === "DELETE") return json(store.connections.revoke(id, key));
      }
      const match = /^\/api\/projects\/([a-z0-9-]+)(\/draft)?$/.exec(path);
      if (req.method === "GET") {
        if (path === "/api/system") return json({ definition: store.definition, cssMetadata: store.cssMetadata, hosted: !!authorize });
        if (path === "/api/projects") return json(store.list());
        const history = /^\/api\/projects\/([a-z0-9-]+)\/history$/.exec(path);
        if (history) return json(store.history(history[1]));
        const fileMatch = /^\/api\/projects\/([a-z0-9-]+)\/publications\/([1-9]\d*)\/([a-z.-]+)$/.exec(path);
        if (fileMatch) {
          const [, id, revision, name] = fileMatch;
          const bytes = store.download(id, Number(revision), name);
          res.writeHead(200, { "Content-Type": "application/octet-stream", "Content-Disposition": `attachment; filename="${name}"` });
          return res.end(bytes);
        }
        if (match && !match[2]) {
          const project = store.get(match[1]);
          return json({ ...project, publication: store.publication(project) });
        }
        const file = path === "/" ? "/index.html" : path;
        if (/^\/(index\.html|preview\.html|assets\/[\w.-]+)$/.test(file) && types[extname(file)]) {
          const content = await readFile(join(dist, file));
          res.writeHead(200, { "Content-Type": types[extname(file)] });
          return res.end(content);
        }
      }
      if (req.method === "POST" && path === "/api/projects") return json(store.create(await readJson(req)), 201);
      const action = /^\/api\/projects\/([a-z0-9-]+)\/(revisions|restore|review|publish)$/.exec(path);
      if (req.method === "POST" && action) return json(store.command(action[1], action[2], await readJson(req)));
      if (req.method === "PUT" && match?.[2]) return json(store.save(match[1], await readJson(req)));
      throw new RequestError(404, "Not found.");
    } catch (error) {
      if (error instanceof RequestError) return json({ message: error.message, current: error.current }, error.status);
      if (error.code === "ENOENT") return json({ message: "Missing file." }, 404);
      console.error("Studio request failed", error.name);
      json({ message: "Studio could not complete this request." }, 500);
    }
  });
}
