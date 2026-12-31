import test from "node:test";
import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import { mkdtempSync, rmSync, writeFileSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createEngine } from "@stylos/engine";
import { initialPublication, releaseFigma, root } from "../../apps/studio/local.mjs";
import { openWorkspace } from "../../apps/studio/store.mjs";
import { settings, impact } from "../../apps/studio/src/comparison.mjs";
import { preflight } from "../../deploy/studio/preflight.mjs";
import { generateRevision } from "../lib/generator.mjs";
import { loadSystemInputs } from "../lib/engine-inputs.mjs";

const seed = await initialPublication();
const { definition, cssMetadata } = loadSystemInputs(root);
// Exercise the serialized inputs used by the standalone server.
const release = JSON.parse(JSON.stringify({ definition, cssMetadata, figma: releaseFigma(seed) }));
const runtime = { ...release, engine: createEngine(release.definition) };

function identity(project) {
  return { projectId: project.id, version: project.version, build: project.draft.system.build,
    baseRevision: project.latestRevision, publishedRevision: project.publishedRevision };
}

async function setup(t) {
  const directory = mkdtempSync(join(tmpdir(), "history-"));
  const open = async (inputs = runtime) => openWorkspace(directory, inputs, () => seed);
  let store = await open();
  t.after(() => { store.close(); rmSync(directory, { recursive: true, force: true }); });
  const id = store.create({ name: "Brand" }).id;
  const current = () => store.get(id);
  const command = (action, data) => store.command(id, action, { ...identity(current()), ...data });
  function edit(anchor, contrast = current().contrast) {
    const configuration = current().draft.configuration;
    configuration.scale.anchor = anchor;
    return store.save(id, { ...identity(current()), configuration, contrast });
  }
  async function restart(inputs, prepare) {
    store.close();
    if (prepare) {
      const db = new DatabaseSync(join(directory, "studio.sqlite"));
      try { prepare(db); } finally { db.close(); }
    }
    store = await open(inputs);
  }
  return { id, current, edit, directory, command, restart, get store() { return store; } };
}

test("immutable files, repeated publication and a checkpoint restore survive restart", async t => {
  const app = await setup(t);
  const { id, command, current, edit, restart } = app;
  assert.equal(app.store.history("stylos").events.length, 1);
  assert.throws(() => command("revisions", { title: " " }), { status: 400 });
  const first = command("revisions", { title: "First", description: "Blue" }).history.revisions[0];
  assert.equal(first.message, "First\n\nBlue");
  assert.equal(first.parentRevision, null);
  assert.equal(command("review", { revision: 1 }).blocked, false);
  assert.equal(current().publishedRevision, null);
  assert.throws(() => app.store.download(id, 1, "tokens.css"), { status: 404 });
  command("publish", { revision: 1 });
  const bytes = app.store.download(id, 1, "tokens.css");
  edit(46);
  const second = command("revisions", { title: "Larger" }).history.revisions[0];
  const offline = await generateRevision(root, second);
  edit(36);
  const before = current().draft;
  const info = command("review", { revision: 2 });
  assert.equal(info.draftDiffers, true);
  assert.ok(info.notices.some(item => item.action === "warn"));
  assert.equal(info.blocked, false);
  command("publish", { revision: 2 });
  assert.equal(app.store.download(id, 2, "tokens.css").toString(), offline.css);
  assert.deepEqual(JSON.parse(app.store.download(id, 2, "figma-library.json")), JSON.parse(JSON.stringify(offline.library)));
  assert.deepEqual(JSON.parse(app.store.download(id, 2, "stylos.lock.json")), second);
  assert.equal(JSON.parse(app.store.download(id, 2, "manifest.json")).revision, 2);
  assert.throws(() => app.store.download(id, 2, "../studio.sqlite"), { status: 404 });
  command("publish", { revision: 1 });
  assert.deepEqual(current().draft, before);
  await restart();
  assert.deepEqual(app.store.history(id).events.map(e => e.revision), [1, 2, 1]);
  assert.deepEqual(app.store.download(id, 1, "tokens.css"), bytes);
  assert.equal(preflight(app.directory, runtime), 2);
  await restart(runtime, db => {
    db.prepare("UPDATE projects SET publishedRevision=2 WHERE id=?").run(id);
    assert.throws(() => preflight(app.directory, runtime), /history disagrees/);
    db.prepare("UPDATE projects SET publishedRevision=1 WHERE id=?").run(id);
  });
  assert.throws(() => command("restore", { revision: 1 }), { status: 409 });
  assert.throws(() => command("restore", { revision: 1, checkpoint: { title: "" } }), { status: 400 });
  assert.deepEqual(current().draft, before);
  command("restore", { revision: 1, checkpoint: { title: "Before restore" } });
  assert.equal(current().draft.baseRevision, 3);
  assert.equal(current().publishedRevision, 1);
  const [restored, checkpoint, r2, r1] = command("revisions", { title: "Resumed" }).history.revisions;
  assert.deepEqual(restored.configuration, first.configuration);
  assert.equal(restored.parentRevision, 3);
  assert.deepEqual(checkpoint.configuration, before.configuration);
  assert.deepEqual([r2, r1], [second, first]);
});

test("stale confirmation, current whole-revision policy, build failure and damaged files preserve Published", async t => {
  const app = await setup(t);
  const { id, command, current, edit, restart } = app;
  await restart(runtime, db => {
    db.exec("DROP TABLE publication_events");
    assert.equal(preflight(app.directory, runtime), 2);
  });
  assert.equal(app.store.history("stylos").events.length, 1);
  command("revisions", { title: "Initial" });
  command("publish", { revision: 1 });
  command("revisions", { title: "Same colors" });
  const old = identity(current());
  assert.equal(command("review", { revision: 2 }).blocked, false);
  edit(42, { aa: "warn", aaa: "block" });
  assert.throws(() => command("publish", { ...old, revision: 2 }), { status: 409 });
  assert.throws(() => command("revisions", { ...old, title: "Stale" }), { status: 409 });
  const blocked = command("review", { revision: 2 });
  assert.equal(blocked.added, 0);
  assert.equal(blocked.blocked, true);
  assert.throws(() => command("publish", { revision: 2 }), { status: 422 });
  command("restore", { revision: 2, discard: true });
  assert.equal(current().contrast.aaa, "block");
  edit(44, { aa: "warn", aaa: "off" });
  await restart({ ...runtime, figma: undefined });
  const before = current();
  assert.throws(() => command("publish", { revision: 2 }), /generate/);
  assert.deepEqual(current(), before);
  assert.equal(app.store.history(id).events.length, 1);
  await restart();
  command("publish", { revision: 2 });
  const saved = current();
  await restart(runtime, db => {
    const row = db.prepare("SELECT directory FROM publications WHERE projectId=? AND revision=1").get(id);
    const file = join(app.directory, row.directory, "tokens.css");
    writeFileSync(file, readFileSync(file, "utf8") + "changed");
  });
  assert.throws(() => command("publish", { revision: 1 }), /verify/);
  assert.throws(() => app.store.download(id, 1, "tokens.css"), { status: 503 });
  assert.deepEqual(current(), saved);
  assert.equal(app.store.history(id).events.length, 2);
});

test("authored and resolved differences include only changed settings and disclose coverage", () => {
  const before = seed.project.draft.configuration;
  const after = structuredClone(before);
  assert.deepEqual(settings(before, after), []);
  after.scale.anchor = 46;
  assert.deepEqual(settings(before, after), [{ path: ["scale", "anchor"], before: 40, after: 46 }]);
  const { engine } = runtime;
  const result = impact({ engine, resolve: config => ({ system: engine.resolve(config) }) }, before, after, seed.project.contrast);
  assert.ok(result.values > 1 && result.components.length);
  assert.equal(result.coverage.partial, true);
});

test("Connect follows Published across rollback and keeps numbered downloads pinned across restarts", async t => {
  const app = await setup(t);
  const { id, edit, command, restart } = app;
  const { token, connection } = app.store.connections.issue(id, { name: "App" });
  const read = (number, name = "manifest.json") => app.store.connections.read(id, "Bearer " + token, number, name);
  const current = () => JSON.parse(read()).revision;
  command("revisions", { title: "First" });
  assert.throws(current, { status: 404 });
  assert.throws(() => read(1), { status: 404 });
  command("publish", { revision: 1 });
  const original = read();
  edit(44);
  command("revisions", { title: "Second" });
  assert.equal(current(), 1);
  assert.throws(() => read(2, "stylos.lock.json"), { status: 404 });
  command("publish", { revision: 2 });
  const pinned = current();
  assert.equal(pinned, 2);
  edit(48);
  command("publish", { revision: 1 });
  await restart();
  assert.deepEqual(read(), original);
  assert.equal(JSON.parse(read(pinned, "stylos.lock.json")).configuration.scale.anchor, 44);
  assert.equal(current(), 1);
  app.store.connections.revoke(id, connection.id);
  await restart();
  assert.throws(current, { status: 401 });
});
