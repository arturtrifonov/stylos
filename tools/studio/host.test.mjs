import test from "node:test";
import assert from "node:assert/strict";
import { once } from "node:events";
import { request } from "node:http";
import { mkdtempSync, rmSync, writeFileSync, readdirSync } from "node:fs";
import { DatabaseSync } from "node:sqlite";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { studioServer } from "../../apps/studio/http.mjs";
import { openStudio, root } from "../../apps/studio/local.mjs";
import { loadSystemInputs } from "../lib/engine-inputs.mjs";
import { ownerAccess } from "../../deploy/studio/auth.mjs";
import { preflight, snapshot } from "../../deploy/studio/preflight.mjs";

const origin = "https://studio.example.com";
const headers = { origin, "x-studio-write": "1", "content-type": "application/json" };

test("the private server requires a verified owner for editor reads and a same-origin session for writes", async () => {
  let clock = 0;
  let subject = "other";
  const provider = {
    start: () => ({ state: "expected", url: "https://id.example.com/login" }),
    finish(url) { assert.equal(url.pathname, "/app/auth/callback"); return subject; },
  };
  assert.throws(() => ownerAccess({ origin, provider }), /owner/);
  assert.throws(() => ownerAccess({ origin: "http://example.com", subject, provider }), /HTTPS/);
  const access = ownerAccess({ origin, subject: "owner", provider, now: () => clock });
  const server = studioServer({ list: () => [], create: input => input }, access);
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  function send(path, cookie = "", extra = {}, method = "GET") {
    return new Promise((resolve, reject) => {
      const req = request({ host: "127.0.0.1", port: server.address().port, path, method,
        headers: { host: "studio.example.com", cookie, ...extra } }, res => {
        res.resume();
        resolve({ status: res.statusCode, cookies: res.headers["set-cookie"], location: res.headers.location });
      });
      req.on("error", reject);
      req.end(method === "GET" ? undefined : "{}");
    });
  }
  async function login() {
    const start = await send("/app/auth/login");
    assert.equal(start.location, "https://id.example.com/login");
    return start.cookies[0].split(";")[0];
  }
  const callback = "/app/auth/callback?state=expected";
  try {
    assert.equal((await send("/health")).status, 204);
    for (const path of ["/", "/api/projects", "/auth/login", "/app/../api/projects", "/apple/"]) {
      assert.equal((await send(path)).status, 404);
    }
    assert.equal((await send("/app/")).location, "/app/auth/login");
    for (const path of ["/app/api/system", "/app/api/projects", "/app/preview.html", "/app/assets/site.js",
      "/app/api/projects/stylos/history", "/app/api/projects/stylos/publications/1/tokens.css"]) {
      assert.equal((await send(path)).status, 401);
    }
    assert.equal((await send("/app/api/projects", "", headers, "POST")).status, 401);
    assert.equal((await send("/app/api/projects/stylos/publish", "", headers, "POST")).status, 401);
    assert.equal((await send(callback, await login())).status, 403);
    subject = "owner";
    const failed = await login();
    assert.equal((await send("/app/auth/callback?state=wrong", failed)).status, 400);
    assert.equal((await send(callback, failed)).status, 400);
    const valid = await login();
    const result = await send(callback, valid);
    assert.equal(result.location, "/app/");
    assert.equal((await send(callback, valid)).status, 400);
    assert.match(result.cookies[1], /HttpOnly; Secure; SameSite=Lax/);
    const session = result.cookies[1].split(";")[0];
    assert.equal((await send("/app/api/projects", session)).status, 200);
    assert.equal((await send("/app/api/projects", session, { host: "wrong.example.com" })).status, 403);
    for (const override of [{ origin: "https://other.example.com" }, { "x-studio-write": "" }, { origin: "" }]) {
      assert.equal((await send("/app/api/projects", session, { ...headers, ...override }, "POST")).status, 403);
    }
    assert.equal((await send("/app/api/projects", session, headers, "POST")).status, 201);
    assert.equal((await send("/app/auth/logout", session, headers, "POST")).status, 204);
    assert.equal((await send("/app/api/projects", session)).status, 401);
    const next = await send(callback, await login());
    clock += 8 * 3600000;
    assert.equal((await send("/app/api/projects", next.cookies[1].split(";")[0])).status, 401);
  } finally { server.close(); }
});

test("abandoned sign-ins cannot reserve every slot and block a new client", async () => {
  let clock = 0;
  const provider = {
    start: async () => ({ state: "expected", url: "https://id.example.com/login" }),
    finish: async () => "owner",
  };
  const access = ownerAccess({ origin, subject: "owner", provider, now: () => clock });
  async function visit(client, cookie = "", url = "/app/auth/login") {
    const headers = { host: "studio.example.com", "x-forwarded-for": client, cookie };
    let response;
    await access({ method: "GET", url, headers }, {
      setHeader() {}, end() {},
      writeHead(status, fields) { response = { status, cookie: fields["Set-Cookie"][0].split(";")[0] }; },
    });
    return response;
  }
  const client = "192.0.2.1";
  const attempts = await Promise.allSettled(Array.from({ length: 10 }, (_, i) => visit(`192.0.2.${i}, ${client}`)));
  assert.equal(attempts.filter(r => r.value?.status === 303).length, 8);
  assert.equal(attempts.filter(r => r.reason?.status === 429).length, 2);
  const retry = await visit(client, attempts[0].value.cookie);
  assert.equal(retry.status, 303);
  const callback = "/app/auth/callback?state=expected";
  const other = await visit("192.0.2.2");
  assert.equal((await visit("192.0.2.2", other.cookie, callback)).status, 303);
  await assert.rejects(visit(client), { status: 429 });
  clock += 600000;
  const fresh = await visit(client);
  for (let i = 1; i <= 100; i++) await visit("2001:db8::" + i);
  const owner = await visit("192.0.2.2");
  assert.equal((await visit("192.0.2.2", owner.cookie, callback)).status, 303);
  await assert.rejects(visit(client, fresh.cookie, callback), { status: 400 });
});

test("back up live drafts, reopen the copy, refuse build changes and detect damaged output", async t => {
  const temp = mkdtempSync(join(tmpdir(), "studio-host-"));
  const runtime = loadSystemInputs(root);
  const data = join(temp, "data"), copy = join(temp, "snapshot");
  const live = await openStudio(data);
  t.after(() => { live.close(); rmSync(temp, { recursive: true, force: true }); });
  const project = live.create({ name: "Acme" });
  const configuration = structuredClone(project.draft.configuration);
  configuration.scale.anchor = 46;
  const draft = live.save(project.id, { projectId: project.id, build: project.draft.system.build,
    configuration, version: 0, baseRevision: null });
  assert.equal(await snapshot(data, copy, runtime), 2);
  await assert.rejects(snapshot(data, copy, runtime), /EEXIST/);
  const restored = await openStudio(copy);
  try { assert.deepEqual(restored.get(project.id), draft); }
  finally { restored.close(); }
  assert.throws(() => preflight(temp, runtime, { fresh: true }), /Missing database/);
  assert.throws(() => preflight(data, { ...runtime, definition: { system: { build: "other" } } }), /upgrade/);
  const db = new DatabaseSync(join(copy, "studio.sqlite"));
  const sql = db.prepare("UPDATE drafts SET system=? WHERE projectId=?");
  sql.run('{"build":"old"}', project.id);
  assert.throws(() => preflight(copy, runtime), /upgrade/);
  sql.run(JSON.stringify(project.draft.system), project.id);
  db.close();
  const folder = readdirSync(join(copy, "artifacts"))[0];
  writeFileSync(join(copy, "artifacts", folder, "published/1/tokens.css"), "damaged");
  assert.throws(() => preflight(copy, runtime), /checksum/);
  assert.equal(preflight(data, runtime), 2);
  assert.deepEqual(live.get(project.id), draft);
});

test("owner manages independent read tokens and products can only fetch verified publications", async t => {
  const temp = mkdtempSync(join(tmpdir(), "studio-connections-"));
  const store = await openStudio(temp);
  const access = ownerAccess({ origin, subject: "owner", provider: {
    start: () => ({ state: "ok", url: "https://id.example.com/login" }),
    finish: () => "owner",
  } });
  const server = studioServer(store, access);
  t.after(() => { server.close(); store.close(); rmSync(temp, { recursive: true, force: true }); });
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  function send(path, extra = {}, method = "GET", data) {
    return new Promise((resolve, reject) => {
      const req = request({ host: "127.0.0.1", port: server.address().port, path: "/app/" + path, method,
        headers: { host: "studio.example.com", ...extra } }, res => {
        const chunks = [];
        res.on("data", chunk => chunks.push(chunk));
        res.on("end", () => {
          const body = Buffer.concat(chunks);
          resolve({ status: res.statusCode, headers: res.headers, body, json: () => JSON.parse(body) });
        });
      });
      req.on("error", reject);
      req.end(JSON.stringify(data));
    });
  }
  const login = await send("auth/login");
  const callback = await send("auth/callback?state=ok", { cookie: login.headers["set-cookie"][0].split(";")[0] });
  const owner = { cookie: callback.headers["set-cookie"][1].split(";")[0] };
  const write = { ...owner, ...headers };
  const project = store.create({ name: "Brand" });
  const manage = "api/projects/stylos/connections";
  const base = "api/connect/stylos/";
  const current = base + "manifest.json";
  assert.equal((await send(manage, headers, "POST", { name: "Web" })).status, 401);
  assert.equal((await send(manage, owner, "POST", { name: "Web" })).status, 403);
  assert.equal((await send(manage, write, "POST", { name: "   " })).status, 400);
  const created = await send(manage, write, "POST", { name: "Web" });
  assert.equal(created.status, 201);
  assert.equal(created.headers["cache-control"], "no-store");
  const { connection, token } = created.json();
  const next = (await send(manage, write, "POST", { name: "Figma" })).json();
  assert.notEqual(next.token, token);
  const read = { authorization: "Bearer " + token };
  const cors = { origin: "null", "access-control-request-method": "GET", "access-control-request-headers": "authorization" };
  for (const path of [current, base + "1/manifest.json", base + "1/figma-library.json"]) {
    const preflight = await send(path, cors, "OPTIONS");
    assert.equal(preflight.status, 204);
    assert.equal(preflight.headers["access-control-allow-headers"], "Authorization");
    assert.equal(preflight.headers["access-control-allow-credentials"], undefined);
    assert.equal((await send(path, { ...owner, origin: "null" })).status, 401);
    const file = await send(path, { ...read, origin: "null" });
    assert.equal(file.status, 200);
    assert.equal(file.headers["access-control-allow-origin"], "*");
  }
  for (const path of [manage, "api/projects", base + "1/tokens.css", base + "1/stylos.lock.json", current + "?a"]) {
    assert.equal((await send(path, cors, "OPTIONS")).headers["access-control-allow-origin"], undefined);
  }
  const info = (await send(manage, owner)).json();
  assert.equal(info.publishedRevision, 1);
  assert.deepEqual(Object.keys(info.connections[0]).sort(), ["createdAt", "id", "name"]);
  assert.ok(!JSON.stringify(info).includes(token));
  assert.equal((await send(current, owner)).status, 401);
  assert.equal((await send(current, { ...read, host: "example.com" })).status, 403);
  for (const path of ["api/projects", manage, "api/projects/stylos/history", "api/projects/stylos",
    "api/projects/stylos/publications/1/tokens.css", "api/connect/" + project.id + "/manifest.json",
    base + "../projects", base + "1/../../projects", current + "?token=" + token]) {
    assert.equal((await send(path, read)).status, 401);
  }
  for (const method of ["PUT", "DELETE", "POST"]) assert.equal((await send(current, read, method)).status, 401);
  assert.equal((await send(current + "?token=" + token)).status, 401);
  const result = await send(current, read);
  assert.equal(result.status, 200);
  assert.equal(result.headers["cache-control"], "no-store");
  assert.equal(result.headers["content-type"], "application/json");
  const manifest = result.json();
  assert.equal(manifest.projectId, "stylos");
  assert.equal(manifest.revision, 1);
  for (const file of ["manifest.json", "stylos.lock.json", "figma-library.json", "tokens.css"]) {
    const response = await send(base + manifest.revision + "/" + file, read);
    assert.equal(response.status, 200);
    assert.ok(response.body.equals(store.download("stylos", 1, file)));
  }
  for (const file of ["1/draft", "1/studio.sqlite", "2/manifest.json", "9007199254740993/tokens.css"]) {
    assert.equal((await send(base + file, read)).status, 404);
  }
  const revoke = manage + "/" + connection.id;
  assert.equal((await send(revoke, owner, "DELETE")).status, 403);
  assert.equal((await send(revoke.replace("stylos", project.id), write, "DELETE")).status, 404);
  assert.equal((await send(revoke, write, "DELETE")).status, 200);
  assert.equal((await send(current, read)).status, 401);
  const other = { authorization: "Bearer " + next.token };
  assert.equal((await send(current, other)).status, 200);
  assert.equal(store.get("stylos").version, 0);
  const db = new DatabaseSync(join(temp, "studio.sqlite"), { readOnly: true });
  const { directory } = db.prepare("SELECT directory FROM publications WHERE projectId='stylos'").get();
  const row = db.prepare("SELECT * FROM connections").get();
  db.close();
  assert.ok(!JSON.stringify(row).includes(next.token));
  writeFileSync(join(temp, directory, "tokens.css"), "damaged");
  assert.equal((await send(current, other)).status, 503);
  assert.equal((await send(base + "1/stylos.lock.json", other)).status, 503);
});
