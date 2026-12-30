import test from "node:test";
import assert from "node:assert/strict";
import { loadSystemInputs } from "../lib/engine-inputs.mjs";
import { defaultProject } from "../lib/project.mjs";
import { exportChanges } from "../lib/color-changes/model.mjs";
import { previewImport } from "../../apps/studio/src/colors/import.mjs";
import { root } from "../../apps/studio/local.mjs";
import { session } from "../../apps/studio/src/session.mjs";

const { definition, engine } = loadSystemInputs(root);
const { colors: snapshot } = definition;
const project = { ...defaultProject(root), version:0 };
const initial = project.draft.configuration;
const edit = (config,path,mode,value) => engine.editPalette(config, {
  kind:"edit", modes:[mode], target:{kind:"paths",paths:[path]}, operation:{kind:"color", value},
}).configuration;
const preview = (config, patch) => previewImport(snapshot, engine, config, patch);

test("Colors import overlays only named cells, coordinates and assignments, preserving other draft work", () => {
  const local = edit(initial, "red/500", "light", "#221144");
  const point = {space:"oklch",lch:[58,0.31,255]};
  const incoming = edit(initial,"blue/700","dark",point).colors;
  const template = "surface/bold/special/{hue}/hover";
  const patch = exportChanges(snapshot, incoming.palette, incoming.coordinates, {
    roles:{"text/primary":{dark:"palette/red/700"}}, scale:{[template]:{dark:"palette/{hue}/500"}},
  });
  const original = structuredClone(local);
  const { configuration, changes } = preview(local,patch);
  assert.deepEqual(local,original);
  assert.equal(changes.length,3);
  assert.equal(configuration.colors.palette["red/500"].light,"#221144");
  assert.deepEqual(configuration.colors.coordinates["dark:blue/700"],point);
  assert.equal(configuration.colors.roles["text/primary"].dark,"palette/red/700");
  assert.equal(configuration.colors.roles["text/primary"].light,"inherit");
  assert.equal(configuration.colors.specialScale[template].dark,"palette/{hue}/500");
  const next = edit(initial,"blue/700","dark","#6255ee");
  const reset = preview(configuration,exportChanges(snapshot,next.colors.palette));
  assert.equal(reset.configuration.colors.coordinates["dark:blue/700"],undefined);
  assert.equal(preview(configuration,patch).changes.length,0);
});

test("reject unsupported modes, fields, sources and invalid bindings before applying any entry", () => {
  const patch = exportChanges(snapshot,edit(initial,"red/500","light","#112233").colors.palette);
  const original = structuredClone(initial);
  assert.throws(() => preview(initial,{...patch, roles:[{mode:"dim"}]}), /Unsupported themes: dim/);
  assert.throws(() => preview(initial,{...patch, coordinates:{"sepia:blue/700":{}}}), /sepia/);
  assert.throws(() => preview(initial,{...patch, themes:{}}), /Unsupported fields/);
  assert.throws(() => preview(initial,{...patch, base:"unknown"}), /source/);
  assert.throws(() => preview(initial,{...patch, roles:[{mode:"dark",path:"fake",after:"palette/red/700"}]}));
  assert.deepEqual(initial,original);
});

test("policy and draft share undo, recovery and optimistic conflicts without adding policy to revision inputs", async () => {
  let backup;
  const policy = {aa:"off",aaa:"block"};
  const current = {...project,version:1,contrast:{aa:"block",aaa:"off"}};
  const options = { validate:engine.resolve, delay:60000, backup:(_,row) => backup = row,
    write:async () => { throw Object.assign(new Error("stale"),{current}); } };
  const editor = session(project,options);
  editor.policy(policy);
  editor.undo();
  assert.equal(editor.snapshot().pending,false);
  editor.redo();
  await editor.flush();
  assert.equal(editor.snapshot().conflict,current);
  assert.deepEqual(backup.contrast,policy);
  assert.deepEqual(backup.configuration,initial);
  const reopened = session(current,options);
  await reopened.recover(backup);
  assert.deepEqual(reopened.snapshot().contrast,policy);
  assert.equal(reopened.snapshot().conflict,current);
  reopened.resolve(false);
  assert.deepEqual(reopened.snapshot().contrast,current.contrast);
  assert.equal(reopened.snapshot().pending,false);
});
