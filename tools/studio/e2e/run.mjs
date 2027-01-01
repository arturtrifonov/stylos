// One disposable project, one generator build, two independent installations.
import assert from "node:assert/strict";
import { once } from "node:events";
import { mkdirSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
import { join } from "node:path";
import { chromium } from "playwright-core";
import { openStudio, root } from "../../../apps/studio/local.mjs";
import { studioServer } from "../../../apps/studio/http.mjs";
import { buildProduct, installProduct } from "../../product-fixture.mjs";
import { editor, inspectProduct } from "./browser.mjs";
import { figmaLibrary } from "./figma.mjs";

mkdirSync(join(root, "build"), { recursive: true });
const folder = mkdtempSync(join(root, "build/studio-e2e-"));
const product = join(folder, "product");
const lock = () => readFileSync(join(product, "stylos.lock.json"));
const store = await openStudio(join(folder, "data"));
const server = studioServer(store);
let browser;
try {
  const { id, draft: initialDraft } = store.create({ name: "Invitation" });
  assert.deepEqual(initialDraft.configuration, store.publication(store.get("stylos")).configuration);
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  const origin = "http://127.0.0.1:" + server.address().port;
  const address = origin + "/api/connect/" + id + "/";
  const { token } = store.connections.issue(id, { name: "Example" });
  const { token: figmaToken } = store.connections.issue(id, { name: "Figma" });
  const cli = await installProduct(product);
  const stylos = (...args) => cli(address, token, ...args);
  browser = await chromium.launch({ channel: "chrome" });
  const page = await browser.newPage({ viewport: { width: 1360, height: 900 }, reducedMotion: "reduce" });
  const errors = [];
  page.on("pageerror", error => errors.push(error.message));
  page.setDefaultTimeout(8000);
  await page.goto(origin + "/#/" + id);
  const studio = editor(page);
  const { token: sourceToken } = store.connections.issue("stylos", { name: "Original" });
  const figma = await figmaLibrary(address, figmaToken, sourceToken);
  const revisions = new Map();

  async function check(step, published, installed, drawn) {
    const before = lock();
    const status = JSON.parse(await stylos("status", "--json"));
    assert.deepEqual([status.published, status.installed, status.compatible, status.current],
      [published, installed, true, published === installed]);
    assert.deepEqual(lock(), before);
    assert.deepEqual(before, store.download(id, installed, "stylos.lock.json"));
    assert.equal(store.get(id).publishedRevision, published);
    assert.equal(figma.revision(), drawn);
    assert.deepEqual(await inspectProduct(browser, product), revisions.get(installed));
    for (const theme of ["light", "dark"]) assert.deepEqual(figma.inspect(theme), revisions.get(drawn)[theme]);
    console.log(step, "· Published r" + published, "· Web r" + installed, "· Figma model r" + drawn);
  }

  await studio.publish("Standard indigo");
  const a = await studio.inspect(1);
  assert.deepEqual(a.light.button, [40, 6]);
  revisions.set(1, a);
  await stylos("init", address);
  const original = await buildProduct(product);
  await figma.update(1);
  await check("Installed A", 1, 1, 1);

  await studio.edit();
  const { configuration } = store.get(id).draft;
  assert.equal(configuration.scale.spacing, 2);
  assert.equal(configuration.families.Button.corners, "round");
  const b = await studio.inspect();
  assert.deepEqual(b.light.button, [46, 23]);
  assert.deepEqual(b.light.input, [46, 10]);
  assert.ok(b.light.padding > a.light.padding);
  for (const theme of ["light", "dark"]) assert.notEqual(a[theme].background, b[theme].background);
  revisions.set(2, b);
  assert.deepEqual(await studio.inspect(1), a);
  await check("Draft B", 1, 1, 1);
  await studio.publish("Green, larger and round");
  assert.deepEqual(await studio.inspect(2), b);
  await check("Published B", 2, 1, 1);

  const revoked = store.connections.issue(id, { name: "Revoked" });
  store.connections.revoke(id, revoked.connection.id);
  await assert.rejects(cli(address, revoked.token, "pull"), /refused the token/);
  await assert.rejects(figma.download(revoked.token), /token/);
  await assert.rejects(figma.download(undefined, "wrong-build"), /Unexpected project, revision or build/);
  assert.deepEqual(lock(), store.download(id, 1, "stylos.lock.json"));
  await stylos("pull");
  await buildProduct(product);
  await check("Updated web", 2, 2, 1);
  await figma.update(2);
  await check("Updated both", 2, 2, 2);

  const draft = store.get(id).draft;
  await studio.rollback();
  assert.deepEqual(store.get(id).draft, draft);
  assert.deepEqual(await studio.inspect(1), a);
  assert.deepEqual(await studio.inspect(), b);
  assert.deepEqual(store.history(id).events.map(event => event.revision), [1, 2, 1]);
  await check("Republished A", 1, 2, 2);
  await figma.update(1);
  await check("Returned Figma", 1, 2, 1);
  await stylos("pull");
  assert.deepEqual(lock(), store.download(id, 1, "stylos.lock.json"));
  await new Promise(resolve => server.close(resolve));
  assert.deepEqual(await buildProduct(product), original, "offline rollback must reproduce the first build");
  assert.deepEqual(await inspectProduct(browser, product), a);
  assert.deepEqual(errors, []);
  console.log("Returned web offline · Published r1 · Web r1 · Figma model r1");
} finally {
  await browser?.close();
  if (server.listening) server.close();
  store.close();
  rmSync(folder, { recursive: true, force: true });
}
