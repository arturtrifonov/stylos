import test from "node:test";
import assert from "node:assert/strict";
import { once } from "node:events";
import { mkdtempSync, rmSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { createHash } from "node:crypto";
import { openStudio } from "../../apps/studio/local.mjs";
import { studioServer } from "../../apps/studio/http.mjs";
import { anchor, radius, iconScale, spacing, round, family, toggle, sizes, densities, summary } from "../../apps/studio/src/geometry.mjs";
import { slider } from "../../apps/studio/src/slider.mjs";
import { session } from "../../apps/studio/src/session.mjs";

const send = (project, anchor) => ({
  projectId: project.id, build: project.draft.system.build, version: project.version,
  baseRevision: project.draft.baseRevision,
  configuration: { ...project.draft.configuration, scale: { ...project.draft.configuration.scale, anchor } },
});

test("bootstrap once, copy the publication, preserve both drafts across restart and reject stale writes", async t => {
  const directory = mkdtempSync(join(tmpdir(), "studio-"));
  let store = await openStudio(directory);
  t.after(() => { store.close(); rmSync(directory, { recursive: true, force: true }); });
  const first = store.get("stylos");
  assert.equal(first.publishedRevision, 1);
  assert.equal(store.list()[0].changed, false);
  store.save("stylos", send(first, 46));
  const acme = store.create({ name: "Acme", description: "Independent" });
  assert.equal(acme.draft.configuration.scale.anchor, 40);
  assert.equal(acme.publishedRevision, null);
  assert.equal(acme.draft.baseRevision, null);
  assert.throws(() => store.save(acme.id, send(first, 36)), /identity/);
  assert.throws(() => store.save(acme.id, { ...send(acme, 36), build: "other" }), /build/);
  assert.throws(() => store.save(acme.id, send(acme, 45)), /anchor/);
  assert.throws(() => store.save(acme.id, { ...send(acme, 36), baseRevision: 1 }), { status: 409 });
  assert.equal(store.get(acme.id).version, 0);
  const contrast = { aa:"off", aaa:"block" };
  assert.throws(() => store.save(acme.id, { ...send(acme, 36), contrast:{ ...contrast, aa:"unknown" } }), { status:422 });
  store.save(acme.id, { ...send(acme, 36), contrast });
  assert.throws(() => store.save(acme.id, { ...send(acme, 38), contrast:first.contrast }), { status:409 });
  store.close();

  store = await openStudio(directory);
  assert.equal(store.list().length, 2);
  assert.equal(store.get("stylos").draft.configuration.scale.anchor, 46);
  assert.equal(store.get(acme.id).draft.configuration.scale.anchor, 36);
  assert.deepEqual(store.get(acme.id).contrast, contrast);
  const db = new DatabaseSync(join(directory, "studio.sqlite"), { readOnly: true });
  const publications = db.prepare("SELECT directory FROM publications").all();
  db.close();
  assert.equal(publications.length, 1);
  const path = join(directory, publications[0].directory);
  const manifest = JSON.parse(readFileSync(join(path, "manifest.json")));
  for (const [file, hash] of Object.entries(manifest.sha256)) {
    assert.equal(createHash("sha256").update(readFileSync(join(path, file))).digest("hex"), hash);
  }

  const server = studioServer(store);
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  try {
    const url = "http://127.0.0.1:" + server.address().port + "/api/projects";
    const json = { "Content-Type": "application/json" };
    const create = origin => fetch(url, { method: "POST", headers: { ...json, origin }, body: '{"name":"Test"}' });
    assert.equal((await create("https://example.com")).status, 403);
    const response = await create(new URL(url).origin);
    assert.equal(response.status, 201);
    const { id } = await response.json();
    const draft = await (await fetch(url + "/" + id)).json();
    assert.equal(draft.publication, null);
    const stylos = await (await fetch(url + "/stylos")).json();
    assert.equal(stylos.draft.configuration.scale.anchor, 46);
    assert.equal(stylos.publication.revision, 1);
    assert.deepEqual(stylos.publication.configuration, first.draft.configuration);
    assert.deepEqual(stylos.publication.system, first.draft.system);
    assert.ok(store.list().every(item => !("publication" in item)));
    const attempts = await Promise.all([32, 48].map(anchor => fetch(url + "/" + id + "/draft",
      { method: "PUT", headers: json, body: JSON.stringify(send(draft, anchor)) })));
    assert.deepEqual(attempts.map(r => r.status).sort(), [200, 409]);
    const conflict = await attempts.find(r => r.status === 409).json();
    assert.deepEqual(conflict.current, store.get(id));
    assert.equal(conflict.current.version, 1);
  } finally {
    server.close();
    await once(server, "close");
  }
});

const original = { id: "acme", version: 0, draft: { baseRevision: null, system: { build: "test" },
  configuration: { scale: { anchor: 40 } } } };
const acknowledged = request => ({ ...original, version: request.version + 1,
  draft: { ...original.draft, configuration: request.configuration } });
const open = (options = {}, project = original) => session(project, {
  write: acknowledged, validate() {}, key: "tab", backup() {}, delay: 60000, ...options,
});
const edit = (editor, field, value) => { editor.preview(field, value); editor.finish(); };

test("a drag commits once, cancel is local, and undo crosses tools within one session", async () => {
  const editor = open();
  const other = open();
  editor.preview(anchor, 32);
  editor.cancel();
  editor.preview(radius, 9);
  edit(editor, radius, 6);
  assert.equal(editor.snapshot().canUndo, false);
  editor.preview(anchor, 42);
  editor.preview(anchor, 44);
  edit(editor, anchor, 46);
  edit(editor, radius, 11);
  editor.undo();
  assert.deepEqual(editor.snapshot().configuration, { scale: { anchor: 46 } });
  editor.undo();
  assert.equal(editor.snapshot().canUndo, false);
  assert.equal(editor.snapshot().pending, false);
  editor.redo();
  await editor.flush();
  assert.equal(editor.snapshot().status, "Saved");
  assert.equal(editor.snapshot().project.draft.configuration.scale.anchor, 46);
  assert.equal(other.snapshot().configuration.scale.anchor, 40);
});

test("a response acknowledges only the sent snapshot, even after undo during a write", async () => {
  const sent = [];
  let release;
  const first = new Promise(resolve => { release = resolve; });
  const editor = open({ async write(input) {
    sent.push(input);
    await first;
    return acknowledged(input);
  } });
  edit(editor, anchor, 48);
  const saving = editor.flush();
  editor.undo();
  await editor.flush();
  release();
  await saving;
  assert.equal(editor.snapshot().status, "Unsaved");
  assert.equal(editor.snapshot().configuration.scale.anchor, 40);
  await editor.flush();
  assert.deepEqual(sent.map(row => [row.version, row.configuration.scale.anchor]), [[0, 48], [1, 40]]);
  assert.equal(editor.snapshot().status, "Saved");
});

test("recover a failed write after reload and require a decision when the server changed", async () => {
  const records = new Map();
  const backup = (key, value) => value ? records.set(key, { key, ...value }) : records.delete(key);
  const first = open({ backup, write() { throw new Error("offline"); } });
  edit(first, anchor, 38);
  await first.flush();
  assert.equal(first.snapshot().status, "Offline");
  const saved = records.get("tab");
  const remote = acknowledged(send(original, 46));
  const writes = [];
  const reopened = open({ backup, key: "new", write(input) { writes.push(input); return acknowledged(input); } }, remote);
  await reopened.recover(saved);
  assert.equal(reopened.snapshot().status, "Conflict");
  assert.equal(reopened.snapshot().configuration.scale.anchor, 38);
  assert.equal(records.has("tab"), false);
  const secondReload = open({ key: "after-reload" }, remote);
  await secondReload.recover(records.get("new"));
  assert.equal(secondReload.snapshot().status, "Conflict");
  await reopened.flush();
  assert.equal(writes.length, 0);
  reopened.resolve(true);
  await reopened.flush();
  assert.equal(writes[0].version, 1);
  assert.equal(reopened.snapshot().project.draft.configuration.scale.anchor, 38);
  reopened.undo();
  assert.equal(reopened.snapshot().configuration.scale.anchor, 46);
  await reopened.flush();
});

test("a stale tab can discard its own edits without sending another write", async () => {
  const current = acknowledged(send(original, 42));
  const editor = open({ write() { throw Object.assign(new Error("conflict"), { current }); } });
  edit(editor, radius, 8);
  await editor.flush();
  assert.equal(editor.snapshot().status, "Conflict");
  editor.resolve(false);
  assert.equal(editor.snapshot().status, "Saved");
  assert.equal(editor.snapshot().canUndo, false);
  assert.deepEqual(editor.snapshot().configuration, current.draft.configuration);
});

test("retry after a lost response accepts an identical server draft", async () => {
  let current;
  const editor = open({ write(input) {
    if (current) throw Object.assign(new Error("conflict"), { current });
    current = acknowledged(input);
    throw new Error("response lost");
  } });
  edit(editor, anchor, 44);
  await editor.flush();
  assert.equal(editor.snapshot().status, "Offline");
  await editor.flush();
  assert.equal(editor.snapshot().status, "Saved");
  assert.equal(editor.snapshot().project.version, 1);
});

test("coalesce a drag, flush its final value before change and discard pending frames on cancel", async () => {
  const validated = [];
  const editor = open({ validate: config => validated.push(config.scale.anchor) });
  let next;
  const drag = slider(editor, run => { next = run; return 0; }, () => next = null);
  const currentAnchor = () => editor.snapshot().configuration.scale.anchor;
  drag.input(anchor, 32);
  drag.input(anchor, 38);
  drag.input(anchor, 34);
  assert.equal(currentAnchor(), 32);
  next();
  assert.deepEqual(validated, [32, 34]);
  drag.input(anchor, 36);
  drag.finish();
  assert.equal(next, null);
  assert.equal(currentAnchor(), 36);
  editor.undo();
  assert.equal(currentAnchor(), 40);
  drag.input(anchor, 46);
  drag.cancel();
  assert.equal(next, null);
  assert.equal(editor.snapshot().pending, false);
});

test("reject a failed preview without committing an intermediate value", () => {
  const editor = open({ validate: config => {
    if (config.scale.anchor === 45) throw new Error("Unsupported size");
  } });
  editor.preview(anchor, 44);
  editor.preview(anchor, 45);
  assert.equal(editor.snapshot().configuration.scale.anchor, 44);
  assert.equal(editor.snapshot().previewError, "Unsupported size");
  editor.finish();
  assert.equal(editor.snapshot().configuration.scale.anchor, 40);
  assert.equal(editor.snapshot().canUndo, false);
  assert.equal(editor.snapshot().pending, false);
  editor.preview(anchor, 38);
  assert.equal(editor.snapshot().previewError, undefined);
  editor.cancel();
});

test("geometry and family choices share gesture history, recovery and resets", async () => {
  const base = { scale: { anchor: 40, sizeStep: "large" }, density: { available: ["regular"] } };
  const initial = { ...original, draft: { ...original.draft, configuration: base } };
  const records = new Map();
  const backup = (key, value) => value ? records.set(key, { key, ...value }) : records.delete(key);
  const editor = open({ backup, write() { throw new Error("offline"); } }, initial);
  const config = () => editor.snapshot().configuration;
  const corners = family("Input", "corners"), shadow = family("Input", "shadow");
  const ladder = ["extra small", "small", "medium", "large", "extra large"];
  edit(editor, sizes, toggle(ladder, ["medium", "extra large"], "extra small"));
  edit(editor, densities, ["compact", "regular"]);
  edit(editor, iconScale, 110);
  edit(editor, radius, [1, 2, 4, 6, 9]);
  edit(editor, round, true);
  edit(editor, corners, "scale");
  edit(editor, shadow, "off");
  const before = config();
  assert.match(summary(before), /XS\/M\/XL.*110% icons.*compact\/regular.*1\/2\/4\/6\/9.*Round on.*Input scale.*shadow off/);
  editor.preview(spacing, -3);
  editor.preview(spacing, -1);
  edit(editor, spacing, 3);
  editor.undo();
  assert.equal(config(), before);
  editor.undo();
  assert.deepEqual(config().families.Input, { corners: "scale" });
  editor.redo();
  editor.redo();
  await editor.flush();
  const reopened = open({ backup, key: "second" }, initial);
  await reopened.recover(records.get("tab"));
  assert.deepEqual(reopened.snapshot().configuration, config());
  edit(reopened, corners, undefined);
  assert.deepEqual(reopened.snapshot().configuration.families.Input, { shadow: "off" });
  edit(reopened, shadow, undefined);
  edit(reopened, iconScale, 100);
  edit(reopened, spacing, 0);
  const reset = reopened.snapshot().configuration;
  assert.ok(!("families" in reset) && !("spacing" in reset.scale) && !("iconScale" in reset.scale));
  assert.deepEqual(reset.corners, { scale: [1, 2, 4, 6, 9], round: true });
  await reopened.flush();
  assert.deepEqual(initial.draft.configuration, base);
});
