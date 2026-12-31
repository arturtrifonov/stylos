import { randomBytes } from "node:crypto";
import { RequestError } from "../../apps/studio/store.mjs";

const SESSION = "__Host-studio-session";
const LOGIN = "__Host-studio-login";
const token = () => randomBytes(32).toString("base64url");
const cookie = (key, value, age) => `${key}=${value}; HttpOnly; Secure; SameSite=Lax; Path=/; Max-Age=${age}`;
const read = (req, key) => req.headers.cookie?.split(";").map(s => s.trim())
  .find(s => s.startsWith(key + "="))?.slice(key.length + 1);

export function ownerAccess({ origin, subject, provider, now = Date.now }) {
  if (!subject?.trim() || !provider || !origin?.startsWith("https://") || new URL(origin).origin !== origin) {
    throw new Error("Studio requires an HTTPS origin and a Pocket ID owner.");
  }
  const host = new URL(origin).host;
  const sessions = new Map(), pending = new Map();
  function prune(map) {
    for (const [id, entry] of map) if (entry.expires <= now()) map.delete(id);
  }

  return async (req, res, productRead = false) => {
    const get = req.method === "GET";
    const url = new URL(req.url, origin);
    const redirect = (location, cookies = []) => {
      res.writeHead(303, { Location: location, "Set-Cookie": cookies });
      res.end();
      return true;
    };
    res.setHeader("Referrer-Policy", "no-referrer");
    if (get && req.url === "/health") {
      res.writeHead(204).end();
      return true;
    }
    if (req.headers.host !== host || url.origin !== origin || !req.url.startsWith("/") || req.url.startsWith("//")) {
      throw new RequestError(403, "Use the configured Studio address.");
    }
    if (!url.pathname.startsWith("/app/")) throw new RequestError(404, "Not found.");
    // Only the token-checked GET and its empty Figma preflight bypass the owner session.
    if (productRead) return false;
    prune(sessions);
    prune(pending);
    const session = read(req, SESSION);
    if (get && url.pathname === "/app/signed-out") {
      res.writeHead(200, { "Content-Type": "text/html; charset=utf-8" });
      res.end('<!doctype html><title>Stylos Studio</title><p>Signed out of Studio.</p><a href="/app/">Sign in</a>');
      return true;
    }
    if (get && url.pathname === "/app/auth/login") {
      pending.delete(read(req, LOGIN));
      // Only Caddy faces the internet. Use the peer it appends, never a caller's prefix.
      const client = req.headers["x-forwarded-for"]?.split(",").at(-1).trim() || req.socket.remoteAddress;
      let count = 0;
      for (const entry of pending.values()) {
        if (entry.client === client && ++count >= 8) throw new RequestError(429, "Too many pending sign-ins.");
      }
      // Reserve before awaiting Pocket ID. Reclaim the oldest attempt at capacity.
      if (pending.size >= 100) pending.delete(pending.keys().next().value);
      const id = token();
      const entry = { client, expires: now() + 600000 };
      pending.set(id, entry);
      let flow;
      try { flow = await provider.start(); }
      catch {
        pending.delete(id);
        throw new RequestError(502, "Cannot reach Pocket ID.");
      }
      if (!pending.has(id)) throw new RequestError(429, "Restart sign-in.");
      entry.flow = flow;
      return redirect(flow.url, [cookie(LOGIN, id, 600)]);
    }
    if (get && url.pathname === "/app/auth/callback") {
      const key = read(req, LOGIN);
      const flow = pending.get(key)?.flow;
      pending.delete(key);
      if (!flow || url.searchParams.get("state") !== flow.state) throw new RequestError(400, "Restart sign-in.");
      let current;
      try { current = await provider.finish(url, flow); }
      catch { throw new RequestError(400, "Cannot verify sign-in."); }
      if (current !== subject) throw new RequestError(403, "This account cannot open Studio.");
      sessions.delete(session);
      if (sessions.size >= 1000) throw new RequestError(429, "Too many active sessions.");
      const id = token();
      sessions.set(id, { expires: now() + 8 * 3600000 });
      return redirect("/app/", [cookie(LOGIN, "", 0), cookie(SESSION, id, 28800)]);
    }
    if (!sessions.has(session)) {
      if (get && ["/app/", "/app/index.html"].includes(url.pathname)) return redirect("/app/auth/login");
      throw new RequestError(401, "Session expired. Sign in again in a new tab and retry.");
    }
    // A cross-origin form cannot supply this header. Never grant CORS here.
    if (!get && (req.headers.origin !== origin || req.headers["x-studio-write"] !== "1")) {
      throw new RequestError(403, "Save from the Studio page.");
    }
    if (req.method === "POST" && url.pathname === "/app/auth/logout") {
      sessions.delete(session);
      res.writeHead(204, { "Set-Cookie": cookie(SESSION, "", 0) }).end();
      return true;
    }
    return false;
  };
}
