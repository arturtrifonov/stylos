import test from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";

import ts from "typescript";

import { examples } from "../apps/example/fixtures.mjs";
import { generateRevision } from "./lib/generator.mjs";
import { pluginManifest, renderPlugin, renderPreview, runnable } from "./build-figma-plugin.mjs";
import { applyLibrary } from "./figma/apply.mts";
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
const run = new Function("figma", "__html__", runnable(code));

/** The built plugin, opened in a stand-in file. `ask` sends what the panel sends, and gives the answer. */
function open(figma = fakeFigma()) {
  const answers = [];
  figma.ui = { postMessage: (message) => answers.push(message), resize() {} };
  figma.showUI = (html) => { figma.shown = html; };
  run(figma, ui);
  return {
    figma,
    async ask(type, message) {
      answers.length = 0;
      await figma.ui.onmessage({ type, ...message });
      return answers.filter((answer) => answer.type !== "progress").pop();
    },
    check(library) { return this.ask("check", { text: JSON.stringify(library) }); },
  };
}
const sizeOf = async (figma) => (await figma.variables.getLocalVariablesAsync()).length + figma.root.children.flatMap((page) => page.children).length;
const linesOf = (plan) => Object.fromEntries(plan.groups.map(({ name, lines }) => [name, lines.length]));

test("Figma takes one file of code and one of the panel, and neither needs anything else", () => {
  assert.deepEqual(pluginManifest("123").permissions, ["teamlibrary"]);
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
  assert.deepEqual(await plugin.ask("ready"), { type: "file", now: null, release: today.release });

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
  const { describe, differences } = new Function(`${source}\nreturn { describe, differences };`)();
  assert.equal(describe(today), `Stylos ${today.release}, 40 px, large step, compact, regular, spacious, primary indigo, info blue, success green, warning amber, danger red, base slate`);
  const again = JSON.parse(JSON.stringify(today));
  assert.deepEqual(differences(again, today), []);
  assert.deepEqual(differences(again, other), [["anchor", "40 px", "34 px"], ["sizeStep", "large step", "small step"], ["primary", "indigo", "teal"]]);
  assert.deepEqual(differences(null, today)[1], ["anchor", "–", "40 px"]);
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

test("copied templates install in order, keep overrides and roll back without swapping libraries", async () => {
  const local = new Map(), published = new Map();
  const clientStorage = {
    async getAsync(key) { return structuredClone(local.get(key)); },
    async setAsync(key, value) { local.set(key, structuredClone(value)); },
  };
  function source(role) {
    const api = fakeFigma();
    api.clientStorage = clientStorage;
    api.root.children[0].name = "Overview";
    api.root.name = role;
    api.variables.importVariableByKeyAsync = api.importStyleByKeyAsync = async key => published.get(key);
    api.variables.getVariableCollectionByIdAsync = async id => published.get(id);
    return open(api);
  }
  async function publish(api) {
    for (const asset of [...await api.variables.getLocalVariablesAsync(), ...await api.variables.getLocalVariableCollectionsAsync(),
      ...await api.getLocalEffectStylesAsync()]) {
      published.set(asset.key, { ...asset, remote: true, valuesByMode: structuredClone(asset.valuesByMode) });
    }
  }
  const main = source("Foundations");
  const components = source("Components");
  const build = (await main.ask("ready")).build;
  const binding = plugin => JSON.parse(plugin.figma.root.getPluginData("stylosInstallation"));
  const preview = (plugin, role, data, installation) => plugin.ask("check", {
    role, installation, build, template: !data.project, text: JSON.stringify(data),
  });
  const apply = async (plugin, role, data, installation) => {
    const plan = await preview(plugin, role, data, installation);
    assert.equal(plan.type, "plan", plan.text);
    assert.ok(plan.due);
    const result = await plugin.ask("apply");
    assert.equal(result.type, "done", result.text);
    const repeat = await preview(plugin, role, data, installation);
    assert.equal(repeat.due, false, repeat.text);
  };
  await apply(main, "Foundations", today);
  const original = binding(main).installation;
  assert.equal(binding(main).project, undefined);
  assert.equal(main.figma.root.children.length, 1);
  assert.equal((await preview(components, "Components", today, original)).type, "error");
  await publish(main.figma);
  await apply(components, "Components", today, original);
  const marks = components.figma.root.children.flatMap(page => page.children).filter(node => node.name.startsWith(".Stylos/"));
  assert.equal(marks.length, 7);
  for (const mark of marks) {
    assert.equal(mark.y, -80);
    assert.equal(mark.children[0].y, 0);
  }
  const shape = marks[0].children[0];
  shape.resize(12, 12);
  shape.y = 86;
  assert.ok((await preview(components, "Components", today, original)).due);
  assert.equal(shape.y, 86);
  await apply(components, "Components", today, original);
  assert.equal(shape.y, 6);
  assert.equal(marks[0].children[0], shape);
  assert.equal(components.figma.root.children.some(p => p.name === "Icon"), false);
  assert.deepEqual(await components.figma.variables.getLocalVariablesAsync(), []);
  const sets = components.figma.root.children.flatMap(page => page.children).filter(node => node.type === "COMPONENT_SET");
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
  assert.equal((await preview(main, "Foundations", r1)).type, "error", "protect template source");
  // Duplicate keeps private stamps. Simulate new publishing keys, remapped IDs and external links to the old file.
  async function duplicate(foundations, prefix) {
    for (const asset of [...await foundations.variables.getLocalVariablesAsync(),
      ...await foundations.variables.getLocalVariableCollectionsAsync(), ...await foundations.getLocalEffectStylesAsync()]) {
      asset.key = asset.id = prefix + asset.id;
      if (asset.variableCollectionId) asset.variableCollectionId = prefix + asset.variableCollectionId;
    }
  }
  const foundations = main.figma;
  await duplicate(foundations, "copy-");
  foundations.root.name = "Foundations (Copy)";
  await main.ask("ready");
  assert.equal(local.get("stylosFoundations")[original].name, "Foundations");
  for (const set of sets) set.publishedKey = "copy-" + set.id;
  variant.id = "copy-" + variant.id;
  assert.equal((await components.ask("ready")).role, "Components");
  assert.equal((await preview(main, "Components", r1)).type, "error");
  assert.equal((await preview(components, "Components", r1, original)).type, "error");
  await apply(main, "Foundations", r1);
  const destination = binding(main).installation;
  assert.notEqual(destination, original);
  assert.equal((await preview(components, "Components", r1, destination)).type, "error");
  await publish(foundations);
  const choice = async () => (await components.ask("ready")).choices.find(item => item.id === destination);
  foundations.root.name = "Renamed";
  await main.ask("ready");
  components.figma.teamLibrary = { async getAvailableLibraryVariableCollectionsAsync() { throw new Error("offline"); } };
  assert.equal((await choice()).name, "Renamed (last seen)");
  components.figma.teamLibrary.getAvailableLibraryVariableCollectionsAsync = async () => [
    { key: "another", name: "component", libraryName: "Unrelated" },
    { key: local.get("stylosFoundations")[destination].collections.component, name: "component", libraryName: "Live name" },
  ];
  assert.equal((await choice()).name, "Live name");
  const map = local.get("stylosFoundations")[destination];
  const before = map.variables["color:text/base"].key;
  map.variables["color:text/base"].key = destination;
  assert.equal((await preview(components, "Components", r1, destination)).type, "error");
  map.variables["color:text/base"].key = before;
  await apply(components, "Components", r1, destination);
  assert.equal(binding(components).installation, destination);
  const id = variant.id;
  assert.ok(Object.keys(variant.explicitVariableModes).every(key => key.startsWith("copy-")));
  for (const button of sets[0].children) {
    assert.ok(button.fills[0].boundVariables.color.id.startsWith("copy-"), button.name);
    assert.equal(Object.keys(button.explicitVariableModes).length, 1);
    assert.ok(Object.keys(button.explicitVariableModes)[0].startsWith("copy-"));
  }
  assert.equal((await preview(components, "Components", r1, original)).type, "error");
  const second = source("Foundations");
  await apply(second, "Foundations", today);
  await duplicate(second.figma, "second-");
  await apply(second, "Foundations", r1);
  await publish(second.figma);
  assert.notEqual(binding(second).installation, destination);
  assert.equal((await preview(components, "Components", r1, binding(second).installation)).type, "error");
  assert.equal((await components.check(r2)).type, "error");
  assert.equal((await preview(main, "Foundations", { ...r1, project: { ...r1.project, build: "f".repeat(64) } })).type, "error");
  for (const data of [r2, r1]) {
    await apply(main, "Foundations", data);
    assert.equal((await preview(components, "Components", data, destination)).type, "error", "old publication");
    await publish(foundations);
    await apply(components, "Components", data, destination);
    assert.equal((await example.getMainComponentAsync()).id, id);
    assert.equal(example.componentProperties[text].value, "Custom text");
    assert.equal(example.componentProperties[slot].value, "other-icon");
  }
  const palette = structuredClone(r1);
  palette.project.revision = 3;
  palette.collections["palette.light"].variables[Object.keys(palette.collections["palette.light"].variables)[0]].values = ["#123456"];
  await apply(main, "Foundations", palette);
  await publish(foundations);
  const change = await preview(components, "Components", palette, destination);
  assert.equal(change.due, true);
  assert.equal(linesOf(change)["Components that change"], undefined);
  await apply(components, "Components", palette, destination);
  local.clear();
  assert.equal((await preview(main, "Foundations", palette)).due, false);
  assert.equal((await preview(components, "Components", palette, destination)).due, false);
});
