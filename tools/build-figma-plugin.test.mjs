import { systemOf } from "./lib/system.mjs";
import test from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";

import ts from "typescript";

import { examples } from "../apps/example/fixtures.mjs";
import { generateRevision } from "./lib/generator.mjs";
import { pluginManifest, renderPlugin, renderPreview, runnable } from "./build-figma-plugin.mjs";
import { applyLibrary } from "./figma/apply.mts";
import { pluginFiles } from "./figma/plugin-files.mjs";
import { fakeFigma } from "./figma/stand-in.mjs";
import { renderLibrary } from "./lib/figma-library.mjs";
import { loadRegistry } from "./lib/registry.mjs";
import { applySetting, settingWith } from "./lib/setting.mjs";

const root = fileURLToPath(new URL("../", import.meta.url));
const entries = loadRegistry(root);
const SQUARE = "M0 0H960V-960H0Z";
const ICONS = { add: SQUARE, check: SQUARE, error: SQUARE, warning: SQUARE, check_circle: SQUARE, close: SQUARE, arrow_drop_down: SQUARE };
const libraryOf = (choices) => renderLibrary(root, entries, applySetting(root, settingWith(choices)), ICONS);
const today = libraryOf({});
const other = libraryOf({ anchor: 34, sizeStep: "small", tones: { primary: "teal" } });
const { code, ui } = renderPlugin(root);
const { open } = pluginFiles(runnable(code), ui);

const sizeOf = async (figma) => (await figma.variables.getLocalVariablesAsync()).length + figma.root.children.flatMap((page) => page.children).length;
const linesOf = (plan) => Object.fromEntries(plan.groups.map(({ name, lines }) => [name, lines.length]));

test("Figma takes one file of code and one of the panel, and neither needs anything else", () => {
  assert.equal(pluginManifest("123").permissions, undefined);
  assert.doesNotMatch(ui, /Published Foundations|Choose a copy/);
  assert.doesNotMatch(code, /teamLibrary|importVariableByKeyAsync|importStyleByKeyAsync|clientStorage/);
  assert.doesNotMatch(code, /^(import|export) /m);
  assert.doesNotMatch(ui, /(src|href)=/);
  assert.doesNotThrow(() => new Function(ui.split("<script>")[1].split("</script>")[0]));
  assert.equal(open().figma.shown, ui);
});

test("the code passes the strict check of types that Figma builds it with", () => {
  assert.doesNotMatch(code, /@ts-|\bany\b[;,)>\]]/, "Figma refuses a comment that switches the check off");
  // Figma's own build knows no JavaScript of 2019 and later, and it knows the names of a browser.
  const options = { strict: true, noUncheckedIndexedAccess: true, noEmit: true, skipLibCheck: true,
    target: ts.ScriptTarget.ES2017, lib: ["lib.es2017.d.ts", "lib.dom.d.ts"], types: [] };
  const host = ts.createCompilerHost(options);
  const { getSourceFile } = host;
  host.getSourceFile = (name, ...more) => (name === "code.ts" ? ts.createSourceFile(name, code, options.target) : getSourceFile.call(host, name, ...more));
  const figmaTypes = createRequire(import.meta.url).resolve("@figma/plugin-typings/index.d.ts");
  const errors = ts.getPreEmitDiagnostics(ts.createProgram(["code.ts", figmaTypes], options, host));
  assert.deepEqual(errors.map(({ file, start, messageText }) =>
    `${file ? file.getLineAndCharacterOfPosition(start).line + 1 : ""}: ${ts.flattenDiagnosticMessageText(messageText, " ")}`), []);
});

test("a person sees what would change, applies it, and the file knows what it has", async () => {
  let plugin = open();
  const { figma } = plugin;
  assert.deepEqual(await plugin.ask("ready"), { type: "file", now: null, release: today.release, build: systemOf(root).build, connect: false, source: undefined });

  const first = await plugin.check(today);
  assert.deepEqual([first.type, first.now, first.next.settings, first.foreign], ["plan", null, today.settings, false]);
  assert.deepEqual(Object.keys(linesOf(first)), ["Link existing objects to Stylos", "New"]);
  assert.deepEqual([await sizeOf(figma), figma.versions], [0, []], "a look changes nothing");

  const now = { release: today.release, settings: today.settings, version: 2 };
  const version = `Before Stylos ${today.release}, 40 px, indigo`;
  assert.deepEqual(await plugin.ask("apply"), { type: "done", version, now });
  assert.deepEqual(figma.versions, [version]);
  assert.deepEqual(Object.keys(figma.root.relaunch), ["update"]);
  plugin = open(figma);
  assert.deepEqual((await plugin.ask("ready")).now, now, "the next person sees it too");

  assert.deepEqual(linesOf(await plugin.check(today)), {}, "nothing is left to do");

  const second = await plugin.check(other);
  assert.deepEqual([second.now, second.next.settings, second.foreign], [now, other.settings, false]);
  assert.deepEqual(Object.keys(linesOf(second)), ["New", "Variables and shadows that change", "Not in this revision, kept for existing users"]);
  await plugin.ask("apply");
  assert.deepEqual((await plugin.ask("ready")).now.settings, other.settings);
});

test("the panel shows every choice of the product on a line of its own", () => {
  const [, source] = /(const NAMES = [\s\S]*?)\n\n/.exec(ui);
  const { describe, differences, NAMES } = new Function(`${source}\nreturn { describe, differences, NAMES };`)();
  assert.equal(describe(today), `Stylos ${today.release}, 40 px, large step, compact, regular, spacious, primary indigo, info blue, success green, warning amber, danger red, base slate`);
  const again = JSON.parse(JSON.stringify(today));
  assert.deepEqual(differences(again, today), []);
  assert.deepEqual(differences(again, other), [["anchor", "40 px", "34 px"], ["sizeStep", "large step", "small step"], ["primary", "indigo", "teal"]]);
  assert.deepEqual(differences(null, today)[1], ["anchor", "–", "40 px"]);
  again.settings.spacing = 2;
  assert.equal(NAMES.spacing, "Spacing");
  assert.deepEqual(differences(today, again), [["spacing", "0", "+2"]]);
  assert.deepEqual(differences(again, today), [["spacing", "+2", "0"]]);
  again.settings.spacing = -1;
  assert.deepEqual(differences(again, today), [["spacing", "-1", "0"]]);
});

test("a choice that changes nothing in the file is applied too, so the file knows its setting", async () => {
  const plugin = open();
  await plugin.check(today);
  await plugin.ask("apply");
  assert.equal((await plugin.check(today)).due, false);
  for (const densities of [["regular"], ["compact", "regular", "spacious"]]) {
    const plan = await plugin.check(libraryOf({ densities }));
    assert.deepEqual([plan.due, Object.keys(linesOf(plan)).filter((name) => !name.startsWith("Not in"))], [true, []]);
    assert.equal((await plugin.ask("apply")).type, "done");
    assert.deepEqual((await plugin.ask("ready")).now.settings.densities, densities);
  }
});

test("a library that the plugin did not make is told apart", async () => {
  const figma = fakeFigma();
  await applyLibrary(figma, today);
  assert.equal((await open(figma).check(other)).foreign, true);
});

test("a wrong file is refused, and so is a library that is newer than the plugin", async () => {
  const plugin = open();
  const said = async (text) => (await plugin.ask("check", { text })).text;
  assert.match(await said("not a file"), /not JSON/);
  for (const text of ["null", "[]", '{"format":"stylos-color-changes"}']) assert.match(await said(text), /not a library of Stylos/);
  const [major, minor, patch] = today.release.split(".").map(Number);
  for (const release of [`${major}.${minor}.${patch + 1}`, `${major}.${minor + 10}.0`, `${major + 1}.0.0`]) {
    assert.match((await plugin.check({ ...today, release })).text, /Update the plugin first/);
    assert.match((await plugin.ask("apply")).text, /Choose a library first/, "a refused library cannot be applied");
  }
  assert.equal((await plugin.check({ ...today, release: "0.3.9" })).type, "plan");
  const { tones, densities, ...sizes } = today.settings;
  assert.match((await plugin.check({ ...today, settings: { ...sizes, ...tones } })).text, /earlier form/);
});

test("without a saved version nothing is changed, and a run that stopped can be finished", async () => {
  const plugin = open();
  await plugin.check(today);
  const save = plugin.figma.saveVersionHistoryAsync;
  plugin.figma.saveVersionHistoryAsync = async () => { throw new Error("no right to edit"); };
  assert.match((await plugin.ask("apply")).text, /nothing was changed. no right to edit/);
  assert.equal(await sizeOf(plugin.figma), 0);
  plugin.figma.saveVersionHistoryAsync = save;

  const { createText } = plugin.figma;
  let left = 200;
  plugin.figma.createText = () => {
    if (!left--) throw new Error("the connection is lost");
    return createText();
  };
  assert.match((await plugin.ask("apply")).text, /only in part\. Apply it again to finish, or go back to “Before Stylos .*the connection is lost/);
  assert.equal((await plugin.ask("ready")).now, null, "a part is not a library");
  plugin.figma.createText = createText;
  assert.equal((await plugin.ask("apply")).type, "done");
  assert.deepEqual(linesOf(await plugin.check(today)), {});
});

test("a second request waits for nobody and changes nothing", async () => {
  const plugin = open();
  const both = await Promise.all([plugin.check(today), plugin.check(other)]);
  assert.equal(both[0].next.settings.anchor, 40);
  await plugin.ask("apply");
  assert.equal((await plugin.ask("ready")).now.settings.anchor, 40);
});

test("the page with the panel holds the same plugin", () => {
  const page = renderPreview(root, { sample: "</script><b>" });
  assert.ok(page.includes(runnable(code)));
  assert.equal(page.split("</script>").length, 2, "nothing inside ends the script");
});

test("the project and revision are verified before marking the file, even when only the number changes", async () => {
  const plugin = open();
  const project = { projectId: "example", revision: 1, build: "a".repeat(64) };
  const library = { ...today, project };
  for (const bad of [{ version: 1 }, { version: 3 }, { version: undefined }, { project: { ...project, revision: 0 } }]) {
    assert.equal((await plugin.check({ ...library, ...bad })).type, "error");
    assert.equal((await plugin.ask("apply")).type, "error");
    assert.equal(await sizeOf(plugin.figma), 0);
  }
  await plugin.check(library);
  assert.deepEqual((await plugin.ask("apply")).now.project, project);
  assert.equal((await plugin.check(library)).due, false);
  assert.match((await plugin.check(other)).text, /belongs to project/);
  assert.match((await plugin.check({ ...library, project: { ...project, projectId: "other" } })).text, /belongs to project/);
  assert.equal((await plugin.ask("apply")).type, "error");
  assert.deepEqual((await plugin.ask("ready")).now.project, project);
  const next = { ...project, revision: 2 };
  assert.equal((await plugin.check({ ...library, project: next })).due, true);
  assert.deepEqual((await plugin.ask("apply")).now.project, next);
  assert.deepEqual((await open(plugin.figma).ask("ready")).now.project, next);
});


test("the built plugin applies all three project revisions and each repeat is clean", async () => {
  const plugin = open();
  for (const record of (await examples()).revisions) {
    const { library } = await generateRevision(root, record);
    const plan = await plugin.check(library);
    assert.equal(plan.due, true, plan.text);
    const result = await plugin.ask("apply");
    assert.equal(result.type, "done", result.text);
    assert.deepEqual(result.now.project, library.project);
    assert.equal((await plugin.check(library)).due, false);
  }
});

test("a v1 file previews adoption once, preserves IDs and refuses later unmarked lookalikes", async () => {
  const figma = fakeFigma();
  const data = structuredClone(today);
  data.sets = data.sets.slice(0, 1);
  data.sets[0].axes = { size: ["medium"], tone: ["base"], state: ["default"] };
  await applyLibrary(figma, data);
  const clear = node => { node.data = {}; node.children?.forEach(clear); };
  clear(figma.root);
  for (const item of [...await figma.variables.getLocalVariableCollectionsAsync(), ...await figma.variables.getLocalVariablesAsync(),
    ...await figma.getLocalEffectStylesAsync()]) clear(item);
  figma.root.setPluginData("stylos", JSON.stringify({ release: data.release, settings: data.settings, version: 1 }));
  const set = figma.root.children.find(page => page.name === "Button").children[0];
  const [main] = set.children;
  const instance = main.createInstance();
  const plugin = open(figma);
  const plan = await plugin.check(data);
  assert.ok(linesOf(plan)["Link existing objects to Stylos"] > 0);
  assert.equal(main.getPluginData("stylosKey"), "");
  assert.equal((await plugin.ask("apply")).now.version, 2);
  assert.equal((await instance.getMainComponentAsync()).id, main.id);
  assert.ok(main.getPluginData("stylosKey"));
  assert.equal((await plugin.check(data)).due, false);
  main.setPluginData("stylosKey", "");
  assert.match((await plugin.check(data)).text, /identity conflict/);
  assert.equal((await plugin.ask("apply")).type, "error");
});

test("one template copy owns all bindings, keeps overrides and rolls back without external libraries", async () => {
  const { source, duplicate } = pluginFiles(runnable(code), ui);
  const main = source();
  const build = (await main.ask("ready")).build;
  const origin = { projectId: "stylos", revision: 2, build };
  const binding = plugin => JSON.parse(plugin.figma.root.getPluginData("stylosInstallation"));
  const publication = { ...today, project: origin };
  const preview = (plugin, data) => plugin.ask("check", { kind: "connect", text: JSON.stringify(data) });
  const apply = async (plugin, data) => {
    const plan = await preview(plugin, data);
    assert.equal(plan.type, "plan", plan.text);
    assert.ok(plan.due);
    const result = await plugin.ask("apply");
    assert.equal(result.type, "done", result.text);
    const repeat = await preview(plugin, data);
    assert.equal(repeat.due, false, repeat.text);
  };
  assert.equal((await preview(main, { ...today, project: { ...origin, build: "f".repeat(64) } })).type, "error");
  await apply(main, publication);
  const original = binding(main).file;
  assert.deepEqual(binding(main).project, origin);
  assert.deepEqual(binding(main).source, origin);
  assert.equal((await main.ask("ready")).original, true);
  assert.equal((await main.check(today)).type, "error");
  const marks = main.figma.root.children.flatMap(page => page.children).filter(node => node.name.startsWith(".Stylos/"));
  assert.equal(marks.length, 7);
  for (const mark of marks) {
    assert.equal(mark.y, -80);
    assert.equal(mark.children[0].y, 0);
  }
  const shape = marks[0].children[0];
  shape.resize(12, 12);
  shape.y = 86;
  assert.ok((await preview(main, publication)).due);
  assert.equal(shape.y, 86);
  await apply(main, publication);
  assert.equal(shape.y, 6);
  assert.equal(marks[0].children[0], shape);
  assert.equal(main.figma.root.children.some(p => p.name === "Icon"), false);
  const variables = await main.figma.variables.getLocalVariablesAsync();
  assert.ok(variables.length > 0);
  assert.ok(variables.every(item => !item.remote && item.name !== "stylos/publication"));
  assert.ok((await main.figma.getLocalEffectStylesAsync()).length > 0);
  const sets = main.figma.root.children.flatMap(page => page.children).filter(node => node.type === "COMPONENT_SET");
  assert.equal(sets.length, today.sets.length);
  const variant = sets[0].children[0];
  const example = variant.createInstance();
  const text = Object.keys(example.componentProperties).find(key => example.componentProperties[key].type === "TEXT");
  const slot = Object.keys(example.componentProperties).find(key => example.componentProperties[key].type === "INSTANCE_SWAP");
  example.setProperties({ [text]: "Custom text", [slot]: "other-icon" });
  const narrow = structuredClone(today);
  for (const set of narrow.sets) {
    if (set.axes.size) set.axes.size = ["medium"];
    if (set.colorsBy.includes("size")) set.colors = { medium: set.colors.medium };
  }
  narrow.collections.size.modes = ["medium"];
  for (const variable of Object.values(narrow.collections.size.variables)) variable.values = variable.values.slice(0, 1);
  const r1 = { ...narrow, project: { projectId: "brand", revision: 1, build } };
  const r2 = { ...other, project: { ...r1.project, revision: 2 } };
  assert.equal((await preview(main, r1)).type, "error", "protect template source");
  assert.equal((await preview(source(), r1)).type, "error", "protect unmarked files");
  const cover = main.figma.root.children[0];
  const note = main.figma.createFrame();
  note.name = "Getting started";
  cover.appendChild(note);
  await duplicate(main.figma, "copy-");
  variant.id = "copy-" + variant.id;
  variant.children[0].id = "copy-" + variant.children[0].id;
  main.figma.root.name = "Renamed";
  assert.equal((await main.ask("ready")).connect, true);
  assert.equal((await preview(main, today)).type, "error");
  const before = binding(main);
  assert.equal((await preview(main, r1)).due, true);
  assert.deepEqual(binding(main), before);
  await apply(main, r1);
  const id = variant.id;
  assert.notEqual(binding(main).file, original);
  assert.deepEqual(binding(main).source, origin);
  assert.equal((await main.check(r2)).type, "error");
  assert.equal((await preview(main, { ...r1, project: { ...r1.project, build: "f".repeat(64) } })).type, "error");
  for (const button of sets[0].children) {
    assert.ok(button.fills[0].boundVariables.color.id.startsWith("copy-"), button.name);
    assert.equal(Object.keys(button.explicitVariableModes).length, 1);
    assert.ok(Object.keys(button.explicitVariableModes)[0].startsWith("copy-"));
  }
  const second = source();
  await apply(second, publication);
  const updated = { ...publication, project: { ...origin, revision: 3 } };
  const key = binding(second).file;
  await apply(second, updated);
  assert.equal(binding(second).file, key);
  assert.deepEqual(binding(second).source, updated.project);
  assert.deepEqual(binding(second).project, updated.project);
  await duplicate(second.figma, "second-");
  const copied = await second.ask("ready");
  assert.equal(copied.copy, true);
  assert.equal(copied.now.project, undefined);
  await apply(second, r1);
  assert.deepEqual(binding(second).source, updated.project);
  assert.notEqual(binding(second).file, binding(main).file);
  for (const data of [r2, r1]) {
    await apply(main, data);
    assert.equal((await preview(second, r1)).due, false);
    assert.equal(cover.children[0], note);
    assert.equal((await example.getMainComponentAsync()).id, id);
    assert.equal(example.componentProperties[text].value, "Custom text");
    assert.equal(example.componentProperties[slot].value, "other-icon");
  }
  const palette = structuredClone(r1);
  palette.project.revision = 3;
  palette.collections["palette.light"].variables[Object.keys(palette.collections["palette.light"].variables)[0]].values = ["#123456"];
  sets[0].x = 321;
  const change = await preview(main, palette);
  assert.equal(change.due, true);
  assert.equal(linesOf(change)["Components that change"], undefined);
  await apply(main, palette);
  assert.equal(sets[0].x, 321, "a palette update leaves layout alone");
  const collision = second.figma.variables.createVariableCollection("Conflict");
  collision.setPluginData("stylosKey", JSON.stringify({ key: "component", id: collision.id }));
  assert.match((await preview(second, r1)).text, /local component collection/);
  await duplicate(main.figma, "again-");
  assert.equal((await main.ask("ready")).type, "error");
  assert.equal((await preview(main, palette)).type, "error", "never adopt a copy of an installed project");
});

test("connect the original in place, then install the same revision in an independent copy", async () => {
  const { source, duplicate } = pluginFiles(runnable(code), ui);
  const file = source();
  const project = { projectId: "stylos", revision: 2, build: (await file.ask("ready")).build };
  const check = () => file.ask("check", { kind: "connect", text: JSON.stringify({ ...today, project }) });
  const install = async () => {
    assert.equal((await check()).due, true);
    assert.equal((await file.ask("apply")).type, "done");
    assert.equal((await check()).due, false);
  };
  await install();
  const root = file.figma.root;
  const binding = () => JSON.parse(root.getPluginData("stylosInstallation"));
  const { file: originalKey, source: origin, templateSizes } = binding();
  root.setPluginData("stylosInstallation", JSON.stringify({ file: originalKey, source: origin, templateSizes }));
  const mark = JSON.parse(root.getPluginData("stylos"));
  delete mark.project;
  root.setPluginData("stylos", JSON.stringify(mark));
  await install();
  assert.equal(binding().file, originalKey);
  assert.deepEqual(binding().project, project);
  assert.equal(binding().original, true);
  await duplicate(file.figma, "duplicate-");
  await install();
  assert.notEqual(binding().file, originalKey);
  assert.equal((await file.ask("ready")).original, false);
  await duplicate(file.figma, "again-");
  assert.equal((await check()).type, "error");
});
