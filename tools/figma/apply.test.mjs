import test from "node:test";
import assert from "node:assert/strict";

import { fileURLToPath } from "node:url";

import { renderLibrary } from "../lib/figma-library.mjs";
import { loadRegistry } from "../lib/registry.mjs";
import { applySetting } from "../lib/setting.mjs";
import { applyLibrary } from "./apply.mts";
import { fakeFigma } from "./stand-in.mjs";

const root = fileURLToPath(new URL("../../", import.meta.url));
const entries = loadRegistry(root);
const SQUARE = "M0 0H960V-960H0Z";
const ICONS = { add: SQUARE, error: SQUARE, warning: SQUARE, check_circle: SQUARE };
const library = renderLibrary(root, entries, undefined, ICONS);

const pageOf = (figma, name) => figma.root.children.find((page) => page.name === name);
const setOf = (figma, name) => figma.root.children.flatMap((page) => page.children).find((node) => node.type === "COMPONENT_SET" && node.name === name);
/** The variable behind each thing that a node binds, by name. */
async function boundTo(figma, node) {
  const [collections, variables] = [await figma.variables.getLocalVariableCollectionsAsync(), await figma.variables.getLocalVariablesAsync()];
  const nameOf = (alias) => {
    const variable = variables.find(({ id }) => id === [alias].flat()[0].id);
    return `${collections.find(({ id }) => id === variable.variableCollectionId).name}:${variable.name}`;
  };
  return {
    ...Object.fromEntries(Object.entries(node.boundVariables).map(([key, alias]) => [key, nameOf(alias)])),
    ...Object.fromEntries(["fills", "strokes"].filter((key) => node[key].length).map((key) => [key, nameOf(node[key][0].boundVariables.color)])),
  };
}

test("an empty file gets every variable, shadow and variant of the library", async () => {
  const figma = fakeFigma();
  const report = await applyLibrary(figma, library);
  const collections = await figma.variables.getLocalVariableCollectionsAsync();
  const variables = await figma.variables.getLocalVariablesAsync();
  assert.deepEqual(collections.map(({ name }) => name), Object.keys(library.collections));
  assert.deepEqual(collections.filter(({ hiddenFromPublishing }) => hiddenFromPublishing).map(({ name }) => name), ["scale"]);
  for (const collection of collections) {
    const wanted = library.collections[collection.name];
    assert.deepEqual(collection.modes.map(({ name }) => name), wanted.modes);
    assert.deepEqual(variables.filter(({ variableCollectionId }) => variableCollectionId === collection.id).map(({ name }) => name), Object.keys(wanted.variables));
  }
  assert.ok(variables.every(({ scopes }) => !scopes.includes("ALL_SCOPES")));
  const styles = await figma.getLocalEffectStylesAsync();
  assert.deepEqual(styles.map(({ name }) => name), Object.keys(library.shadows));
  // CSS writes the upper shadow first, and Figma the lower one.
  const layers = library.shadows["elevation/3"];
  const { effects } = styles.find(({ name }) => name === "elevation/3");
  assert.deepEqual(effects.map(({ offset, radius, spread }) => [offset.y, radius, spread]), layers.map(({ y, blur, spread }) => [y, blur, spread]).reverse());
  assert.equal(effects[0].boundVariables.color.id, variables.find(({ name }) => name === "shadow/primary").id);
  assert.deepEqual(report.sets.map(({ name, variants }) => [name, variants]), [["Button Base", 100], ["Button Outline", 100], ["Button Ghost", 100], ["Label", 25], ["Input Text", 140]]);
  assert.deepEqual(report.unknown, []);
  assert.equal(setOf(figma, "Button Base").descriptionMarkdown, library.sets[0].description);
  // Otherwise Figma does not show the parts of a hidden icon, and a second run breaks.
  assert.equal(figma.skipInvisibleInstanceChildren, false);
});

test("a variant binds what the library says, and the properties reach its parts", async () => {
  const figma = fakeFigma();
  await applyLibrary(figma, library);
  const set = setOf(figma, "Button Outline");
  assert.equal(set.children[0].name, "tone=base, size=extra small, state=default");
  const variant = set.children.find(({ name }) => name === "tone=danger, size=large, state=hover");
  const sizes = {
    height: "component:button/height", paddingLeft: "component:button/padding", paddingRight: "component:button/padding", itemSpacing: "component:button/gap",
    topLeftRadius: "component:button/radius", topRightRadius: "component:button/radius", bottomLeftRadius: "component:button/radius", bottomRightRadius: "component:button/radius",
  };
  const border = Object.fromEntries(["Top", "Right", "Bottom", "Left"].map((side) => [`stroke${side}Weight`, "border:width/normal"]));
  assert.deepEqual(await boundTo(figma, variant), { ...sizes, ...border, fills: "color:surface/subtle/danger/hover", strokes: "color:border/danger" });
  const size = (await figma.variables.getLocalVariableCollectionsAsync()).find(({ name }) => name === "size");
  assert.deepEqual(variant.explicitVariableModes, { [size.id]: size.modes.find(({ name }) => name === "large").modeId });

  assert.deepEqual(variant.children.map(({ name }) => name), ["leading icon", "label text", "trailing icon", "focus"]);
  const [leading, label, trailing, ring] = variant.children;
  assert.deepEqual([leading.primaryAxisAlignItems, trailing.primaryAxisAlignItems], ["MAX", "MIN"], "each icon hangs out towards its own edge");
  const text = await boundTo(figma, label);
  assert.deepEqual([text.fontSize, text.lineHeight, text.fills, label.textCase], ["component:button/text", "component:button/text", "color:text/danger", "UPPER"]);
  assert.deepEqual([ring.x, ring.y, ring.width, ring.height], [-2, -2, variant.width + 4, variant.height + 4]);

  const nameOf = (id) => id.split("#")[0];
  const linked = (node) => Object.fromEntries(Object.entries(node.componentPropertyReferences).map(([key, id]) => [key, nameOf(id)]));
  assert.deepEqual(linked(leading), { visible: "has leading icon" });
  assert.deepEqual(linked(leading.children[0].children[0]), { mainComponent: "leading icon" });
  assert.deepEqual(linked(label), { characters: "label text" });
  assert.deepEqual(linked(ring), { visible: "is focused" });

  const off = set.children.find(({ name }) => name === "tone=danger, size=large, state=disabled");
  assert.ok(!off.children.some(({ name }) => name === "focus"), "a disabled button takes no focus");
  assert.equal(off.effectStyleId, "");
  assert.notEqual(variant.effectStyleId, "");
});

test("a field is a column with its label, and binds what the library says", async () => {
  const figma = fakeFigma();
  await applyLibrary(figma, library);
  const set = setOf(figma, "Input Text");
  const variant = (state, validation, filled) => set.children.find(({ name }) => name === `size=large, state=${state}, validation=${validation}, is filled=${filled}`);
  const linked = (node) => Object.fromEntries(Object.entries(node.componentPropertyReferences ?? {}).map(([key, id]) => [key, id.split("#")[0]]));
  const styles = await figma.getLocalEffectStylesAsync();
  const shadowOf = (node) => styles.find(({ id }) => id === node.effectStyleId)?.name;

  const wrong = variant("default", "error", "true");
  assert.deepEqual([wrong.layoutMode, wrong.width, (await boundTo(figma, wrong)).itemSpacing], ["VERTICAL", 220, "component:input/label gap"]);
  const [name, box] = wrong.children;
  assert.deepEqual([name.name, box.name, linked(name)], ["label", "field", { visible: "has label" }]);
  const inner = await name.children[0].getMainComponentAsync();
  assert.deepEqual([inner.parent.name, inner.name], ["Label", "size=large, state=default, validation=error"]);
  assert.ok(name.children[0].isExposedInstance, "a designer reaches the text of the label from the field");

  const bound = await boundTo(figma, box);
  assert.deepEqual([bound.height, bound.paddingLeft, bound.itemSpacing, bound.topLeftRadius, bound.fills, bound.strokes],
    ["component:input/height", "component:input/padding", "component:input/gap", "component:input/radius", "color:background/base", "color:border/danger"]);
  // Figma draws the spread of a shadow only for a frame that clips.
  assert.deepEqual([box.clipsContent, box.strokesIncludedInLayout, shadowOf(box)], [true, false, "elevation/1"]);
  assert.deepEqual(box.children.map((node) => node.name), ["leading icon", "value", "suffix text", "validation", "trailing icon"]);
  const [leading, value, suffix, mark] = box.children;
  assert.deepEqual([leading, value, suffix].map(linked), [{ visible: "has leading icon" }, { characters: "value" }, { visible: "has suffix text", characters: "suffix text" }]);
  assert.deepEqual([value.textAutoResize, value.textTruncation, value.maxLines, value.layoutSizingHorizontal], ["HEIGHT", "ENDING", 1, "FILL"]);
  const [disc] = mark.children;
  const sign = disc.children[0].children[0];
  assert.deepEqual([(await sign.getMainComponentAsync()).name, (await boundTo(figma, disc)).fills, (await boundTo(figma, sign.children[0])).fills],
    ["error", "color:background/danger", "color:border/danger"]);

  assert.equal(shadowOf(variant("focus", "off", "true").children[1]), "focus/base");
  assert.equal(shadowOf(variant("read only", "off", "true").children[1]), undefined);
  assert.equal(variant("disabled", "error", "true"), undefined, "a field that nobody can type in has no result of a check");
  const empty = variant("default", "off", "false").children[1];
  assert.deepEqual(empty.children.map((node) => node.name), ["leading icon", "placeholder", "suffix text", "trailing icon"]);
  assert.equal(empty.children[1].visible, true, "the place stays without a placeholder");
  assert.deepEqual(linked(empty.children[1].children[0]), { visible: "has placeholder", characters: "placeholder text" });
});

test("the line under a label is always there for a result of a check, and a disabled label has no star", async () => {
  const figma = fakeFigma();
  await applyLibrary(figma, library);
  const set = setOf(figma, "Label");
  const variant = (state, validation) => set.children.find(({ name }) => name === `size=medium, state=${state}, validation=${validation}`);
  const line = (node) => node.children.find(({ name }) => name === "additional text");
  const switched = (node) => Object.keys(line(node).componentPropertyReferences).includes("visible");
  assert.deepEqual([switched(variant("default", "off")), line(variant("default", "off")).visible], [true, false]);
  assert.deepEqual([switched(variant("default", "error")), line(variant("default", "error")).visible], [false, true]);
  assert.deepEqual(variant("default", "off").children[0].children.map(({ name }) => name), ["label text", "required"]);
  assert.deepEqual(variant("disabled", "off").children[0].children.map(({ name }) => name), ["label text"]);
});

test("a second run changes nothing", async () => {
  const figma = fakeFigma();
  await applyLibrary(figma, library);
  const { made, changes, same } = await applyLibrary(figma, library);
  assert.deepEqual([made, changes], [[], []]);
  assert.ok(same > 10000);
});

test("a change made by hand is put right, and nothing is made twice", async () => {
  const figma = fakeFigma();
  await applyLibrary(figma, library);
  const variables = await figma.variables.getLocalVariablesAsync();
  const set = setOf(figma, "Button Base");
  const [variant] = set.children;
  const id = variant.id;
  variant.fills = [];
  variant.clipsContent = true;
  variant.setBoundVariable("paddingLeft", variables.find(({ name }) => name === "input/padding"));
  variant.children.find(({ name }) => name === "label text").textCase = "ORIGINAL";
  variables.find(({ name }) => name === "button/height").description = "mine";
  const label = Object.keys(set.definitions).find((key) => key.startsWith("label text"));
  set.editComponentProperty(label, { defaultValue: "Click" });

  const { made, changes } = await applyLibrary(figma, library);
  assert.deepEqual(made, []);
  assert.deepEqual([...changes].sort(), [
    "Button Base: label text", "component:button/height: description",
    ...["label text: textCase", "clipsContent", "fills", "paddingLeft"].map((what) => `Button Base: ${variant.name}: ${what}`),
  ].sort());
  assert.equal(setOf(figma, "Button Base").children[0].id, id);
});

test("a part of a field that was changed by hand is put right", async () => {
  const figma = fakeFigma();
  await applyLibrary(figma, library);
  const variant = setOf(figma, "Input Text").children.find(({ name }) => name === "size=medium, state=hover, validation=warning, is filled=false");
  const [name, box] = variant.children;
  const [ok] = setOf(figma, "Label").children;
  name.children[0].swapComponent(ok);
  const mark = box.children.find((node) => node.name === "validation");
  const sign = mark.children[0].children[0].children[0];
  sign.swapComponent(pageOf(figma, "Icon").children.find((icon) => icon.name === "error"));
  mark.visible = false;
  box.clipsContent = false;
  await box.setEffectStyleIdAsync("");
  // A hidden text: Figma gives a wrong size of it, and a run must not trip over that.
  const words = box.children.find((node) => node.name === "placeholder").children[0];
  assert.equal(words.visible, false);
  words.maxLines = 3;

  const { made, changes } = await applyLibrary(figma, library);
  assert.deepEqual(made, []);
  assert.deepEqual([...changes].sort(), ["Label: main component", "field: clipsContent", "field: shadow", "icon: main component",
    "placeholder text: maxLines", "validation: visible"].map((what) => `Input Text: ${variant.name}: ${what}`));
  assert.equal(words.visible, false);
  assert.deepEqual((await applyLibrary(figma, library)).changes, []);
});

test("another setting changes the numbers and the colours of the chosen tones, and every variant and variable stays the same one", async () => {
  const figma = fakeFigma();
  await applyLibrary(figma, library);
  const ids = async () => [...(await figma.variables.getLocalVariablesAsync()).filter(({ name }) => !name.startsWith("px ")).map(({ id }) => id),
    ...["Button", "Label", "Input Text"].flatMap((page) => pageOf(figma, page).children).flatMap((set) => [set.id, ...set.children.map(({ id }) => id)])];
  const before = await ids();
  const other = renderLibrary(root, entries, applySetting(root, { anchor: 34, difference: 0.16, primary: "teal", danger: "rose" }), ICONS);
  const { changes, unknown } = await applyLibrary(figma, other);
  assert.deepEqual(await ids(), before);
  const colors = changes.filter((what) => what.startsWith("color:"));
  assert.ok(["primary", "danger"].every((tone) => colors.some((what) => what.includes(tone))));
  assert.ok(colors.every((what) => /primary|danger/.test(what)), colors.join(", "));
  const numbers = changes.filter((what) => !what.startsWith("color:"));
  assert.ok(numbers.length && numbers.every((what) => what.startsWith("density:") || what.startsWith("scale:")), numbers.join(", "));
  assert.deepEqual((await applyLibrary(figma, other)).changes, []);
  // Numbers that no step takes any more are left for a person to delete.
  assert.ok(unknown.length && unknown.every((name) => name.startsWith("scale:px ")), unknown.join(", "));
});

test("what the library does not know is listed and stays", async () => {
  const figma = fakeFigma();
  await applyLibrary(figma, library);
  const [size] = (await figma.variables.getLocalVariableCollectionsAsync()).filter(({ name }) => name === "size");
  figma.variables.createVariable("object/mine", size, "FLOAT");
  const variant = figma.createComponent();
  variant.name = "tone=loud, size=medium, state=default";
  setOf(figma, "Button Ghost").appendChild(variant);
  const { made, changes, unknown } = await applyLibrary(figma, library);
  assert.deepEqual([made, changes], [[], []]);
  assert.deepEqual(unknown, ["size:object/mine", "Button Ghost: tone=loud, size=medium, state=default"]);
  assert.equal(setOf(figma, "Button Ghost").children.length, 101);
});

/** Everything that a file holds, to compare two moments. */
const stateOf = async (figma) => JSON.stringify([figma.root, await figma.variables.getLocalVariableCollectionsAsync(), await figma.variables.getLocalVariablesAsync(),
  await figma.getLocalEffectStylesAsync()], (key, value) => (["parent", "main"].includes(key) ? value?.id : value));

test("a run without writing says what a run would do, and changes nothing", async () => {
  const spoil = {
    "an empty file": async (figma) => figma,
    "a file that is right": (figma) => applyLibrary(figma, library),
    "a file of another setting": (figma) => applyLibrary(figma, renderLibrary(root, entries, applySetting(root, { anchor: 34, primary: "teal" }), ICONS)),
    "a file that lost some things": async (figma) => {
      await applyLibrary(figma, library);
      const drop = (list, of) => list.splice(list.findIndex(of), 1);
      const set = setOf(figma, "Input Text");
      drop(set.children, ({ name }) => name === "size=medium, state=default, validation=off, is filled=true");
      drop(set.children[0].children[1].children, ({ name }) => name === "leading icon");
      drop(set.children[0].children[1].children, ({ name }) => name === "value");
      delete set.definitions[Object.keys(set.definitions).find((key) => key.startsWith("has suffix text"))];
      drop(pageOf(figma, "Button").children, ({ name }) => name === "Button Ghost");
      drop(pageOf(figma, "Icon").children, ({ name }) => name === "error");
      for (const name of ["button/height", "px 40", "shadow/base"]) figma.lose(name);
      figma.lose("elevation/2");
      const label = setOf(figma, "Label").children[3];
      label.children[0].children[0].visible = false;
    },
  };
  for (const [name, prepare] of Object.entries(spoil)) {
    const figma = fakeFigma();
    await prepare(figma);
    const before = await stateOf(figma);
    const plan = await applyLibrary(figma, library, { write: false });
    assert.equal(await stateOf(figma), before, `${name} is as it was`);
    const { made, changes, unknown } = await applyLibrary(figma, library);
    assert.deepEqual({ made: plan.made, changes: plan.changes, unknown: plan.unknown }, { made, changes, unknown }, name);
    assert.equal(made.length + changes.length > 0, name !== "a file that is right", name);
    const again = await applyLibrary(figma, library);
    assert.deepEqual([again.made, again.changes], [[], []], `${name}: a second run`);
  }
});

test("the report names a new thing once, and says what a value was and becomes", async () => {
  const figma = fakeFigma();
  const { made, changes } = await applyLibrary(figma, library);
  assert.deepEqual(changes, []);
  assert.deepEqual(made.filter((what) => /^(collection size|component|page)/.test(what)), [
    `collection size, ${Object.keys(library.collections.size.variables).length} variables`, "page Button", "component Button Base, 100 variants",
    "component Button Outline, 100 variants", "component Button Ghost, 100 variants", "page Label", "component Label, 25 variants",
    "page Input Text", "component Input Text, 140 variants",
  ]);
  const steps = [];
  const other = renderLibrary(root, entries, applySetting(root, { anchor: 34, primary: "teal" }), ICONS);
  const plan = await applyLibrary(figma, other, { write: false, step: async (one) => { steps.push(one); } });
  assert.ok(plan.changes.includes("density:object/height/medium in regular: px 40 → px 34"), plan.changes.join("\n"));
  assert.ok(plan.changes.some((what) => /^color:.*primary.* in light: indigo\/\d+ → teal\/\d+$/.test(what)));
  assert.deepEqual([steps.length, steps[0], steps.pop()], [465, { name: "Button Base", done: 1, of: 465 }, { name: "Input Text", done: 465, of: 465 }]);
});
