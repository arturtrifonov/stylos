import test from "node:test";
import assert from "node:assert/strict";

import { fileURLToPath } from "node:url";

import { loadSystemInputs } from "../lib/engine-inputs.mjs";
import { defaultProject } from "../lib/project.mjs";
import { renderLibrary } from "../lib/figma-library.mjs";
import { loadRegistry } from "../lib/registry.mjs";
import { applySetting, settingWith } from "../lib/setting.mjs";
import { applyLibrary } from "./apply.mts";
import { fakeFigma } from "./stand-in.mjs";

const root = fileURLToPath(new URL("../../", import.meta.url));
const entries = loadRegistry(root);
const SQUARE = "M0 0H960V-960H0Z";
const ICONS = { add: SQUARE, check: SQUARE, error: SQUARE, warning: SQUARE, check_circle: SQUARE, close: SQUARE, arrow_drop_down: SQUARE };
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
  assert.deepEqual(report.sets.map(({ name, variants }) => [name, variants]), [["Button Base", 100], ["Button Outline", 100], ["Button Ghost", 100],
    ["Button Icon Base", 100], ["Button Icon Outline", 100], ["Button Icon Ghost", 100],
    ["Button Inner", 4], ["Dropdown Item Default", 40], ["Dropdown", 5], ["Label", 25], ["Input Text", 140], ["Select", 140]]);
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
  assert.deepEqual(linked(leading.children[0].children[0].children[0]), { mainComponent: "leading icon" });
  const [mask, ink] = leading.children[0].children;
  assert.deepEqual([mask.isMask, mask.maskType, ink.layoutPositioning], [true, "ALPHA", "ABSOLUTE"]);
  assert.deepEqual(ink.constraints, { horizontal: "STRETCH", vertical: "STRETCH" });
  assert.equal((await boundTo(figma, ink)).fills, text.fills);
  const external = figma.createComponent();
  const [slot] = mask.children;
  slot.swapComponent(external);
  assert.deepEqual((await applyLibrary(figma, library, { write: false })).changes, []);
  assert.equal(await slot.getMainComponentAsync(), external);
  assert.equal((await boundTo(figma, ink)).fills, text.fills);
  assert.deepEqual(linked(label), { characters: "label text" });
  assert.deepEqual(linked(ring), { visible: "is focused" });

  const off = set.children.find(({ name }) => name === "tone=danger, size=large, state=disabled");
  assert.ok(!off.children.some(({ name }) => name === "focus"), "a disabled button takes no focus");
  assert.equal(off.effectStyleId, "");
  assert.notEqual(variant.effectStyleId, "");

  const square = setOf(figma, "Button Icon Outline").children.find(node => node.name === variant.name);
  const target = await boundTo(figma, square);
  assert.equal(target.width, "component:button icon/height");
  assert.equal(target.height, target.width);
  assert.equal(target.topLeftRadius, "component:button icon/radius");
  assert.deepEqual([square.primaryAxisAlignItems, square.counterAxisAlignItems], ["CENTER", "CENTER"]);
  assert.deepEqual(square.children.map(node => node.name), ["icon", "focus"]);
  const [icon, outline] = square.children;
  assert.equal((await boundTo(figma, icon)).width, "component:button icon/icon");
  assert.deepEqual(linked(icon.children[0].children[0].children[0]), { mainComponent: "icon" });
  assert.deepEqual(linked(outline), { visible: "is focused" });
  assert.equal((await boundTo(figma, outline)).topLeftRadius, "radius:focus/button icon");
  assert.equal(square.effectStyleId, variant.effectStyleId);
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

test("a button inside a component has no size of its own, and what stands around it follows its size", async () => {
  const figma = fakeFigma();
  await applyLibrary(figma, library);
  const set = setOf(figma, "Button Inner");
  const [rest, hover, active, off] = set.children;
  assert.deepEqual(set.children.map((variant) => variant.children.map(({ name }) => name)),
    [["icon", "focus"], ["halo", "icon", "focus"], ["halo", "icon", "focus"], ["icon"]], "no halo at rest, and no ring where the keys do not come");
  assert.ok([rest, hover, active, off].every(({ explicitVariableModes }) => !Object.keys(explicitVariableModes).length), "it takes the size of what it stands in");
  const bound = await boundTo(figma, hover);
  assert.deepEqual([bound.width, bound.height], ["component:button inner/height", "component:button inner/height"]);
  const [halo, icon, ring] = hover.children;
  const place = (node) => [node.x / hover.width, node.y / hover.height, node.width / hover.width, node.height / hover.height].map((part) => Number(part.toFixed(3)));
  assert.deepEqual([place(halo), place(ring)], [[-0.2, -0.2, 1.4, 1.4], [-0.05, -0.05, 1.1, 1.1]]);
  for (const node of [halo, ring]) assert.deepEqual([node.layoutPositioning, node.constraints], ["ABSOLUTE", { horizontal: "SCALE", vertical: "SCALE" }]);
  assert.deepEqual([(await boundTo(figma, halo)).fills, (await boundTo(figma, active.children[0])).fills],
    ["color:surface/subtle/base/hover", "color:surface/subtle/base/active"]);
  assert.ok(icon, "the icon stands over the halo");

  halo.x = 0;
  const { made, changes } = await applyLibrary(figma, library);
  assert.deepEqual([made, changes], [[], ["Button Inner: state=hover: halo: place"]]);
  assert.deepEqual(place(halo), [-0.2, -0.2, 1.4, 1.4]);
});

test("a select has the button that empties it, and an arrow while a person can open it", async () => {
  const figma = fakeFigma();
  await applyLibrary(figma, library);
  const set = setOf(figma, "Select");
  const box = (state, validation, filled) => set.children
    .find(({ name }) => name === `size=large, state=${state}, validation=${validation}, is filled=${filled}`).children[1];
  const names = (node) => node.children.map(({ name }) => name);
  assert.deepEqual(names(box("default", "error", "true")), ["leading icon", "value", "suffix text", "clear", "validation", "arrow"]);
  assert.deepEqual(names(box("default", "off", "false")), ["leading icon", "placeholder", "suffix text", "arrow"], "an empty one has nothing to clear");
  for (const state of ["read only", "disabled"]) assert.deepEqual(names(box(state, "off", "true")), ["leading icon", "value", "suffix text"]);

  const clear = box("hover", "off", "true").children[3];
  assert.equal(clear.componentPropertyReferences.visible.split("#")[0], "has clear button");
  const [button] = clear.children;
  const main = await button.getMainComponentAsync();
  assert.deepEqual([main.parent.name, main.name], ["Button Inner", "state=default"]);
  assert.equal(button.isExposedInstance, false, "a designer has nothing to change in it");
  const own = await boundTo(figma, button);
  assert.deepEqual([own.width, own.height], ["component:input/icon secondary", "component:input/icon secondary"], "it is as large as the mark");
  const icon = () => Object.entries(button.componentProperties).find(([key]) => key.startsWith("icon#"))[1].value;
  const iconNamed = (name) => pageOf(figma, "Icon").children.find((one) => one.name === name).id;
  assert.equal(icon(), iconNamed("close"));

  const arrow = box("hover", "off", "true").children.at(-1).children[0].children[0];
  assert.deepEqual([(await arrow.getMainComponentAsync()).name, arrow.componentPropertyReferences], ["arrow_drop_down", undefined], "nobody chooses another arrow");

  const [key] = Object.keys(button.componentProperties).filter((name) => name.startsWith("icon#"));
  button.setProperties({ [key]: iconNamed("error") });
  const { made, changes } = await applyLibrary(figma, library);
  assert.deepEqual([made, changes], [[], ["Select: size=large, state=hover, validation=off, is filled=true: Button Inner: icon"]]);
  assert.equal(icon(), iconNamed("close"));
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

test("an option stands level with its icon, and only a chosen one has the mark", async () => {
  const figma = fakeFigma();
  await applyLibrary(figma, library);
  const set = setOf(figma, "Dropdown Item Default");
  const variant = (size, state, chosen) => set.children.find(({ name }) => name === `size=${size}, state=${state}, is selected=${chosen}`);
  const own = (name) => `component:dropdown item/${name}`;
  const row = variant("medium", "hover", true);
  const bound = await boundTo(figma, row);
  assert.deepEqual([bound.paddingLeft, bound.paddingRight, bound.paddingTop, bound.paddingBottom, bound.itemSpacing, bound.topLeftRadius, bound.fills],
    [own("padding"), own("padding"), own("padding block"), own("padding block"), own("gap"), own("radius"), "color:surface/subtle/primary/hover"]);
  assert.equal(row.counterAxisAlignItems, "MIN");
  assert.deepEqual(row.children.map(({ name }) => name), ["icon", "texts", "check", "focus"]);
  const [icon, texts, check, ring] = row.children;
  assert.deepEqual([icon.primaryAxisAlignItems, check.primaryAxisAlignItems], ["MAX", "MIN"], "each one hangs out towards its own edge");
  const lines = await boundTo(figma, texts);
  assert.deepEqual([lines.paddingTop, lines.paddingBottom, lines.itemSpacing], [own("text inset"), own("text inset"), own("line gap")]);
  assert.deepEqual(texts.children.map(({ name, visible }) => [name, visible]), [["label text", true], ["additional text", false]]);

  const sign = check.children[0].children[0];
  assert.equal((await sign.getMainComponentAsync()).name, "check");
  assert.deepEqual([sign.componentPropertyReferences, (await boundTo(figma, sign.children[0])).fills], [undefined, "color:text/primary"], "nobody chooses another mark");
  assert.deepEqual(variant("medium", "hover", false).children.map(({ name }) => name), ["icon", "texts", "focus"]);
  assert.deepEqual(variant("medium", "disabled", true).children.map(({ name }) => name), ["icon", "texts", "check"], "nobody comes to a disabled one with the keys");
  // A list has little space around its options, so the ring stands inside.
  assert.deepEqual([ring.x, ring.y, ring.width, ring.height], [2, 2, row.width - 4, row.height - 4]);
  ring.x = -2;
  const { made, changes } = await applyLibrary(figma, library);
  assert.deepEqual([made, changes, ring.x], [[], [`Dropdown Item Default: ${row.name}: focus: place`], 2]);
});

test("a list has a slot for its options, and its bands are off until they are needed", async () => {
  const figma = fakeFigma();
  const combine = figma.combineAsVariants;
  figma.combineAsVariants = (nodes, page) => {
    // Reproduce the seven lost labels in the last Dropdown variant.
    const xl = nodes.find(node => node.name === "size=extra large");
    for (const slot of xl?.children ?? []) {
      if (slot.type === "SLOT") for (const instance of slot.children) instance.changed = {};
    }
    return combine(nodes, page);
  };
  await applyLibrary(figma, library);
  const set = setOf(figma, "Dropdown");
  const list = set.children.find(({ name }) => name === "size=large");
  const own = (name) => `component:dropdown/${name}`;
  assert.deepEqual([list.layoutMode, list.width, list.clipsContent, list.strokesIncludedInLayout], ["VERTICAL", 220, true, true]);
  assert.deepEqual(list.children.map(({ type, name, visible }) => [type, name, visible]),
    [["SLOT", "back slot", false], ["SLOT", "search slot", false], ["SLOT", "content slot", true], ["SLOT", "actions slot", false]]);
  const [back, search, content, actions] = list.children;
  assert.deepEqual(Object.keys(back.componentPropertyReferences).sort(), ["slotContentId", "visible"], "a slot keeps its own property beside the switch");
  const inside = await boundTo(figma, content);
  assert.equal(search.height, 40, "an empty slot is as high as a field, and not 100");
  assert.deepEqual([inside.paddingLeft, inside.paddingTop, inside.paddingBottom, inside.itemSpacing], [own("padding"), own("padding"), own("padding end"), own("padding")]);
  // A border on one side: the line between two bands.
  const edges = async (slot) => [Object.keys(await boundTo(figma, slot)).filter((key) => key.startsWith("stroke")), slot.strokeRightWeight];
  assert.deepEqual([await edges(back), await edges(actions)], [[["strokeBottomWeight", "strokes"], 0], [["strokeTopWeight", "strokes"], 0]]);

  const texts = (slot) => slot.children.map((node) => Object.entries(node.componentProperties).find(([key]) => key.startsWith("label text"))[1].value);
  assert.ok(set.children.some(node => node.name === "size=extra large"));
  for (const variant of set.children) {
    assert.deepEqual(variant.children.map(texts), [["Back"], [], [1, 2, 3, 4, 5, 6].map((i) => `Option ${i}`), []], variant.name);
  }
  const main = await content.children[0].getMainComponentAsync();
  assert.deepEqual([main.parent.name, main.name], ["Dropdown Item Default", "size=large, state=default, is selected=false"]);
  assert.equal(content.children[0].layoutSizingHorizontal, "FILL");

  // What was changed by hand comes back, in a slot that is hidden too.
  content.children[1].setProperties({ [Object.keys(main.parent.definitions).find((key) => key.startsWith("label text"))]: "Mine" });
  back.layoutAlign = "INHERIT";
  search.strokeLeftWeight = 1;
  const { made, changes } = await applyLibrary(figma, library);
  assert.deepEqual([made, changes], [[], ["back slot: layoutAlign", "search slot: strokeLeftWeight", "option 2: label text"].map((what) => `Dropdown: size=large: ${what}`)]);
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
    ...["Button", "Button Inner", "Dropdown Item Default", "Dropdown", "Label", "Input Text", "Select"].flatMap((page) => pageOf(figma, page).children).flatMap((set) => [set.id, ...set.children.map(({ id }) => id)])];
  const before = await ids();
  const other = renderLibrary(root, entries, applySetting(root, settingWith({ anchor: 34, sizeStep: "small", tones: { primary: "teal", danger: "rose" } })), ICONS);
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

test("switching Round on and off reuses focus variables and preserves separate field bindings", async () => {
  const figma = fakeFigma();
  await applyLibrary(figma, library);
  const { engine } = loadSystemInputs(root);
  const draft = defaultProject(root).draft.configuration;
  const ids = async () => (await figma.variables.getLocalVariablesAsync()).map(v => v.id);
  const before = await ids();
  for (const round of [true, false]) {
    const system = engine.resolve({ ...draft, corners: { scale: 1, round }, families: { Input: { corners: "scale" } } });
    const data = renderLibrary(root, entries, system, ICONS);
    const { made, changes, unknown } = await applyLibrary(figma, data);
    assert.deepEqual([made, unknown], [[], []]);
    assert.ok(changes.length);
    assert.deepEqual(await ids(), before);
    for (const [name, key] of [["Select", "select"], ["Input Text", "input"]]) {
      const field = setOf(figma, name).children[0].children.find(node => node.name === "field");
      assert.equal((await boundTo(figma, field)).topLeftRadius, `component:${key}/radius`);
    }
    assert.deepEqual((await applyLibrary(figma, data)).changes, []);
  }
});

test("a Medium-only project draws only Medium and reuses variants when sizes return", async () => {
  const figma = fakeFigma();
  const only = renderLibrary(root, entries, applySetting(root, settingWith({ sizes: ["medium"], spacing: 3 })), ICONS);
  await applyLibrary(figma, only);
  const list = () => setOf(figma, "Dropdown").children;
  assert.deepEqual(list().map(node => node.name), ["size=medium"]);
  const medium = list()[0].id;
  await applyLibrary(figma, library);
  const ids = () => Object.fromEntries(list().map(node => [node.name, node.id]));
  const full = ids();
  assert.equal(full["size=medium"], medium);
  assert.equal(Object.keys(full).length, 5);
  const reduced = await applyLibrary(figma, only);
  assert.ok(reduced.unknown.includes("size: mode extra small"));
  assert.deepEqual(ids(), full);
  await applyLibrary(figma, library);
  assert.deepEqual(ids(), full);
});

test("a density that the product gave up stays with its numbers and is listed, and it is put right when it comes back", async () => {
  const figma = fakeFigma();
  await applyLibrary(figma, library);
  const only = renderLibrary(root, entries, applySetting(root, settingWith({ anchor: 34, densities: ["regular"] })), ICONS);
  const height = async (mode) => {
    const collection = (await figma.variables.getLocalVariableCollectionsAsync()).find(({ name }) => name === "density");
    const all = await figma.variables.getLocalVariablesAsync();
    const { id } = all.find(({ name }) => name === "object/height/medium").valuesByMode[collection.modes.find(({ name }) => name === mode).modeId];
    return all.find((variable) => variable.id === id).name;
  };
  const plan = await applyLibrary(figma, only, { write: false });
  const { made, changes, unknown } = await applyLibrary(figma, only);
  assert.deepEqual([plan.changes, plan.unknown], [changes, unknown]);
  assert.deepEqual(unknown.filter((what) => what.includes("mode")), ["density: mode compact", "density: mode spacious"]);
  assert.ok(![...made, ...changes].some((what) => /compact|spacious/.test(what)));
  assert.deepEqual([await height("regular"), await height("compact")], ["px 34", "px 32"]);

  const back = renderLibrary(root, entries, applySetting(root, settingWith({ anchor: 34, densities: ["compact", "regular"] })), ICONS);
  assert.deepEqual((await applyLibrary(figma, back)).unknown.filter((what) => what.includes("mode")), ["density: mode spacious"]);
  assert.equal(await height("compact"), "px 26");

  // A variable that comes later has a number there too: a frame in that density would lose its size.
  figma.lose("object/height/medium");
  await applyLibrary(figma, only);
  assert.deepEqual([await height("regular"), await height("compact"), await height("spacious")], ["px 34", "px 34", "px 34"]);

  // A file that never had the density gets it as a new mode.
  const empty = fakeFigma();
  await applyLibrary(empty, only);
  assert.deepEqual((await applyLibrary(empty, back)).made.filter((what) => what.includes("mode")), ["density: mode compact"]);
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
    "a file of another setting": (figma) => applyLibrary(figma, renderLibrary(root, entries, applySetting(root, settingWith({ anchor: 34, tones: { primary: "teal" } })), ICONS)),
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
      const option = setOf(figma, "Dropdown Item Default");
      delete option.definitions[Object.keys(option.definitions).find((key) => key.startsWith("label text"))];
      drop(setOf(figma, "Dropdown").children[1].children, (slot) => slot.name === "content slot");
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
    "component Button Outline, 100 variants", "component Button Ghost, 100 variants", "page Button Icon",
    "component Button Icon Base, 100 variants", "component Button Icon Outline, 100 variants", "component Button Icon Ghost, 100 variants",
    "page Button Inner", "component Button Inner, 4 variants", "page Dropdown Item Default",
    "component Dropdown Item Default, 40 variants", "page Dropdown", "component Dropdown, 5 variants", "page Label", "component Label, 25 variants",
    "page Input Text", "component Input Text, 140 variants", "page Select", "component Select, 140 variants",
  ]);
  const steps = [];
  const other = renderLibrary(root, entries, applySetting(root, settingWith({ anchor: 34, tones: { primary: "teal" } })), ICONS);
  const plan = await applyLibrary(figma, other, { write: false, step: async (one) => { steps.push(one); } });
  assert.ok(plan.changes.includes("density:object/height/medium in regular: px 40 → px 34"), plan.changes.join("\n"));
  assert.ok(!plan.changes.some(change => change.includes("a variable of another file")));
  assert.ok(plan.changes.some((what) => /^color:.*primary.* in light: indigo\/\d+ → teal\/\d+$/.test(what)));
  assert.deepEqual([steps.length, steps[0], steps.pop()], [954, { name: "Button Base", done: 1, of: 954 }, { name: "Select", done: 954, of: 954 }]);
});

const sample = () => {
  const data = structuredClone(library);
  data.sets = data.sets.slice(0, 2);
  for (const set of data.sets) set.axes = { tone: ["base"], size: ["medium"], state: ["default", "hover"] };
  return data;
};

test("an existing icon moves into its mask without losing its identity or swap", async () => {
  const figma = fakeFigma();
  const data = sample();
  await applyLibrary(figma, data);
  const square = setOf(figma, "Button Base").children[0].children[0].children[0];
  const [mask] = square.children;
  const [original] = mask.children;
  const swap = original.componentPropertyReferences.mainComponent;
  const external = figma.createComponent();
  original.swapComponent(external);
  // Recreate the previous layout, with the icon directly in the size frame.
  square.appendChild(original);
  square.children.splice(0, 2);
  const preview = await applyLibrary(figma, data, { write: false, adopt: false });
  assert.equal(preview.made.length, 2);
  assert.equal(original.parent, square);
  await applyLibrary(figma, data, { adopt: false });
  const [wrapper, ink] = square.children;
  assert.equal(wrapper.children[0], original);
  assert.equal(original.componentPropertyReferences.mainComponent, swap);
  assert.equal(await original.getMainComponentAsync(), external);
  assert.equal(ink.name, "icon color");
  original.swapComponent(figma.createComponent());
  assert.equal(wrapper.isMask, true);
  assert.equal(original.isMask, false);
  const repeat = await applyLibrary(figma, data, { write: false, adopt: false });
  assert.deepEqual([...repeat.made, ...repeat.changes, ...repeat.retained], []);
});

test("a registry rename, property rename, layer move and reordered axes preserve instance overrides", async () => {
  const figma = fakeFigma();
  const data = sample();
  await applyLibrary(figma, data);
  const set = setOf(figma, "Button Base");
  const [main] = set.children;
  const { engine } = loadSystemInputs(root);
  assert.equal(JSON.parse(main.getPluginData("stylosKey")).key,
    engine.component("Button", { axes: { size: "medium", variant: "base", tone: "base" } }).variant);
  const instance = main.createInstance();
  const icon = pageOf(figma, "Icon").children[1];
  const key = name => Object.keys(set.componentPropertyDefinitions).find(id => id.startsWith(name + "#"));
  const label = key("label text");
  const visible = key("has leading icon");
  const swap = key("leading icon");
  instance.setProperties({ [label]: "Save", [visible]: true, [swap]: icon.id });
  const renamed = renderLibrary(root, entries.map(e => e.id === "Button" ? { ...e, name: "Action" } : e), undefined, ICONS);
  const [base] = data.sets;
  for (const set of data.sets) {
    const next = renamed.sets.find(item => item.fixed.variant === set.fixed.variant && item.page === set.page);
    set.pageName = next.pageName;
    set.name = next.name;
  }
  base.axes = { state: ["default", "hover"], tone: ["base"], size: ["medium"] };
  base.properties.find(p => p.name === "label text").label = "Caption";
  const layer = main.children[1];
  base.parts[1].label = "Caption";
  base.parts.unshift(...base.parts.splice(1, 1));
  const before = await stateOf(figma);
  const plan = await applyLibrary(figma, data, { write: false, adopt: false });
  assert.equal(await stateOf(figma), before);
  assert.deepEqual(plan.made, []);
  const applied = await applyLibrary(figma, data, { adopt: false });
  assert.deepEqual(applied.changes, plan.changes);
  assert.equal(setOf(figma, "Action Base"), set);
  assert.equal(set.parent, pageOf(figma, "Action"));
  assert.equal(await instance.getMainComponentAsync(), main);
  assert.equal(set.children[0], main);
  assert.equal(main.children[0], layer);
  assert.equal(layer.name, "Caption");
  const caption = key("Caption");
  assert.equal(caption, label.replace("label text", "Caption"));
  assert.equal(layer.componentPropertyReferences.characters, caption);
  assert.deepEqual([caption, visible, swap].map(k => instance.componentProperties[k].value), ["Save", true, icon.id]);
  const repeat = await applyLibrary(figma, data, { write: false, adopt: false });
  assert.deepEqual([repeat.linked, repeat.made, repeat.changes, repeat.retained], [[], [], [], []]);
});

test("copies, name collisions, wrong types and incompatible axes stop even earlier edits", async () => {
  const figma = fakeFigma();
  const data = sample();
  await applyLibrary(figma, data);
  const set = setOf(figma, "Button Outline");
  const first = (await figma.variables.getLocalVariablesAsync())[0];
  first.description = "Preserve until the conflict is resolved";
  const blocked = async next => {
    const before = await stateOf(figma);
    for (const write of [false, true]) await assert.rejects(applyLibrary(figma, next, { write, adopt: false }), /identity conflict/);
    assert.equal(await stateOf(figma), before);
  };
  for (const spoil of [
    s => { s.properties[0].type = "TEXT"; },
    s => { s.parts[1].type = "row"; s.parts[1].parts = []; },
    s => { s.axes.extra = ["one"]; },
    s => { s.properties.push(s.properties[0]); },
    s => { s.axes.size.push("medium"); },
    s => { s.parts[1].label = s.parts[0].name; },
  ]) {
    const next = structuredClone(data);
    spoil(next.sets[1]);
    await blocked(next);
  }
  const copy = figma.createComponent();
  set.appendChild(copy);
  copy.name = set.children[0].name;
  await blocked(data);
  copy.name = "Copy";
  copy.setPluginData("stylosKey", set.children[0].getPluginData("stylosKey"));
  await blocked(data);
});

test("retired layers, variants, properties and whole sets remain available when a revision returns", async () => {
  const figma = fakeFigma();
  const original = sample();
  await applyLibrary(figma, original);
  const set = setOf(figma, "Button Base");
  const outline = setOf(figma, "Button Outline");
  const [main, hover] = set.children;
  const focus = main.children.at(-1);
  const keys = Object.keys(set.definitions);
  const next = sample();
  next.sets.pop();
  next.sets[0].axes.state.pop();
  next.sets[0].properties.shift();
  next.sets[0].parts.pop();
  const plan = await applyLibrary(figma, next, { write: false });
  assert.equal(plan.retained.length, 4);
  for (const name of ["Button Outline", "state=hover", "is focused", "focus"]) assert.ok(plan.retained.some(line => line.endsWith(name)));
  const all = await applyLibrary(figma, { ...next, sets: [] });
  assert.ok(all.retained.includes("Button / Button Outline"));
  await applyLibrary(figma, next);
  const again = await applyLibrary(figma, original);
  assert.deepEqual([again.made, again.retained], [[], []]);
  assert.equal(setOf(figma, "Button Outline"), outline);
  assert.equal(set.children[1], hover);
  assert.equal(main.children.at(-1), focus);
  assert.deepEqual(Object.keys(set.definitions), keys);
});

test("manual label changes to variables, modes, effects and icons keep the original objects", async () => {
  const data = sample();
  const figma = fakeFigma();
  await applyLibrary(figma, data);
  const [collection] = await figma.variables.getLocalVariableCollectionsAsync();
  const [variable] = await figma.variables.getLocalVariablesAsync();
  const [style] = await figma.getLocalEffectStylesAsync();
  const icon = pageOf(figma, "Icon").children[0];
  const objects = [collection, collection.modes[0], variable, style, icon];
  const names = objects.map(x => x.name);
  objects.forEach(x => { x.name = "Renamed"; });
  const result = await applyLibrary(figma, data, { adopt: false });
  assert.deepEqual(result.made, []);
  assert.deepEqual(objects.map(x => x.name), names);
});
