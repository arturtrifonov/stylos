import test from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";

import ts from "typescript";

import { examples } from "../apps/example/fixtures.mjs";
import { generateRevision } from "./lib/generator.mjs";
import { renderPlugin, renderPreview, runnable } from "./build-figma-plugin.mjs";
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
  assert.doesNotMatch(code, /^(import|export) /m);
  assert.doesNotMatch(ui, /(src|href)=|https?:/);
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
  assert.deepEqual(Object.keys(figma.root.relaunch), [figma.pluginId]);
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
