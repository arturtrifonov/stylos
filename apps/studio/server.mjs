import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { extname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { openStudio, RequestError, root } from "./store.mjs";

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

export function studioServer(store) {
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
      if (![`localhost:${port}`, `127.0.0.1:${port}`].includes(host) || (origin && origin !== "http://" + host)) {
        throw new RequestError(403, "Use the local Studio address.");
      }
      const path = new URL(req.url, "http://" + host).pathname;
      const match = /^\/api\/projects\/([a-z0-9-]+)(\/draft)?$/.exec(path);
      if (req.method === "GET") {
        if (path === "/api/system") return json({ definition: store.definition, cssMetadata: store.cssMetadata });
        if (path === "/api/projects") return json(store.list());
        if (match && !match[2]) return json(store.get(match[1]));
        const file = path === "/" ? "/index.html" : path;
        if (/^\/(index\.html|preview\.html|assets\/[\w.-]+)$/.test(file) && types[extname(file)]) {
          const content = await readFile(join(dist, file));
          res.writeHead(200, { "Content-Type": types[extname(file)] });
          return res.end(content);
        }
      }
      if (req.method === "POST" && path === "/api/projects") return json(store.create(await readJson(req)), 201);
      if (req.method === "PUT" && match?.[2]) return json(store.save(match[1], await readJson(req)));
      throw new RequestError(404, "Not found.");
    } catch (error) {
      if (error instanceof RequestError) return json({ message: error.message, current: error.current }, error.status);
      if (error.code === "ENOENT") return json({ message: "Missing file." }, 404);
      console.error(error);
      json({ message: "Studio could not complete this request." }, 500);
    }
  });
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const store = await openStudio(resolve(process.env.STUDIO_DATA || join(root, ".local/studio")));
  const server = studioServer(store);
  server.listen(Number(process.env.STUDIO_PORT ?? 5174), "127.0.0.1", () => {
    console.log(`Studio is running at http://127.0.0.1:${server.address().port}/`);
  });
  server.on("close", store.close);
  for (const signal of ["SIGINT", "SIGTERM"]) process.once(signal, () => server.close());
}
