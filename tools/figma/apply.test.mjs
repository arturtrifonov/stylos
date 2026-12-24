import test from "node:test";
import assert from "node:assert/strict";

import { fileURLToPath } from "node:url";

import { renderLibrary } from "../lib/figma-library.mjs";
import { loadRegistry } from "../lib/registry.mjs";
import { applyLibrary } from "./apply.mjs";

const root = fileURLToPath(new URL("../../", import.meta.url));
const entries = loadRegistry(root);
const ICONS = { add: "M0 0H960V-960H0Z" };
const library = renderLibrary(root, entries, undefined, ICONS);

// A small stand-in for the Plugin API: it keeps what it is given, and refuses what Figma
// refuses as far as the drawing depends on it. It has no layout, so how a file looks is
// checked in Figma itself.

function fakeFigma() {
  let last = 0;
  const id = () => `1:${++last}`;
  const collections = [];
  const variables = [];
  const styles = [];

  class Node {
    constructor(type) {
      Object.assign(this, {
        id: id(), type, name: type, children: [], parent: null, x: 0, y: 0, width: 100, height: 40, fills: [], strokes: [],
        boundVariables: {}, explicitVariableModes: {}, componentPropertyReferences: null, effectStyleId: "", descriptionMarkdown: "",
        layoutMode: "NONE", layoutPositioning: "AUTO", clipsContent: true,
      });
    }
    insertChild(at, node) {
      if (node.parent) node.parent.children.splice(node.parent.children.indexOf(node), 1);
      this.children.splice(at, 0, node);
      node.parent = this;
    }
    appendChild(node) { this.insertChild(this.children.length, node); }
    resize(width, height) { Object.assign(this, { width, height }); }
    resizeWithoutConstraints(width, height) { this.resize(width, height); }
    async loadAsync() {}
    setBoundVariable(key, variable) {
      const alias = { type: "VARIABLE_ALIAS", id: variable.id };
      if (key === "strokeWeight") for (const side of ["Top", "Right", "Bottom", "Left"]) this.boundVariables[`stroke${side}Weight`] = alias;
      else this.boundVariables[key] = this.type === "TEXT" ? [alias] : alias;
    }
    setExplicitVariableModeForCollection(collection, mode) { this.explicitVariableModes[collection.id] = mode; }
    async setEffectStyleIdAsync(style) { this.effectStyleId = style; }
    createInstance() {
      const instance = new Node("INSTANCE");
      for (const { name, fills } of this.children) instance.appendChild(Object.assign(new Node("VECTOR"), { name, fills }));
      return instance;
    }
    get componentPropertyDefinitions() { return this.definitions; }
    addComponentProperty(name, type, defaultValue) {
      const key = `${name}#${id()}`;
      this.definitions[key] = { type, defaultValue };
      return key;
    }
    editComponentProperty(key, change) {
      Object.assign(this.definitions[key], change);
      return key;
    }
  }

  const page = (name) => Object.assign(new Node("PAGE"), { name });
  const document = new Node("DOCUMENT");
  document.appendChild(page("Icon"));
  const [current] = document.children;
  const make = (type) => () => {
    const node = new Node(type);
    current.appendChild(node);
    return node;
  };
  const bound = (target, field, variable) => ({ ...target, boundVariables: { [field]: { type: "VARIABLE_ALIAS", id: variable.id } } });

  return {
    root: document,
    variables: {
      getLocalVariableCollectionsAsync: async () => [...collections],
      getLocalVariablesAsync: async () => [...variables],
      createVariableCollection(name) {
        const collection = {
          id: id(), name, hiddenFromPublishing: false, modes: [{ modeId: id(), name: "Mode 1" }],
          renameMode(modeId, to) { this.modes.find((mode) => mode.modeId === modeId).name = to; },
          addMode(to) { return this.modes[this.modes.push({ modeId: id(), name: to }) - 1].modeId; },
        };
        collections.push(collection);
        return collection;
      },
      createVariable(name, collection, resolvedType) {
        assert.ok(!variables.some((other) => other.variableCollectionId === collection.id && other.name === name), `${name} is there twice`);
        const variable = {
          id: id(), name, resolvedType, variableCollectionId: collection.id, scopes: ["ALL_SCOPES"], codeSyntax: {}, description: "", valuesByMode: {},
          setVariableCodeSyntax(platform, text) { this.codeSyntax[platform] = text; },
          removeVariableCodeSyntax(platform) { delete this.codeSyntax[platform]; },
          setValueForMode(mode, value) {
            const type = value?.type === "VARIABLE_ALIAS" ? variables.find((other) => other.id === value.id).resolvedType
              : typeof value === "number" ? "FLOAT" : typeof value === "string" ? "STRING" : "COLOR";
            assert.equal(type, resolvedType, `${name} takes ${resolvedType}`);
            this.valuesByMode[mode] = value;
          },
        };
        variables.push(variable);
        return variable;
      },
      setBoundVariableForPaint: bound,
      setBoundVariableForEffect: bound,
    },
    getLocalEffectStylesAsync: async () => [...styles],
    createEffectStyle() {
      const style = { id: `S:${id()}`, name: "Effect", effects: [] };
      styles.push(style);
      return style;
    },
    createPage() {
      const node = page("Page");
      document.appendChild(node);
      return node;
    },
    createFrame: make("FRAME"),
    createComponent: make("COMPONENT"),
    createText: make("TEXT"),
    createRectangle: make("RECTANGLE"),
    createNodeFromSvg: make("FRAME"),
    flatten([node], parent) {
      node.parent.children.splice(node.parent.children.indexOf(node), 1);
      const shape = new Node("VECTOR");
      parent.appendChild(shape);
      return shape;
    },
    combineAsVariants(nodes, parent) {
      assert.ok(nodes.length);
      const set = Object.assign(new Node("COMPONENT_SET"), { definitions: {} });
      for (const node of [...nodes]) set.appendChild(node);
      parent.appendChild(set);
      return set;
    },
    listAvailableFontsAsync: async () => [{ fontName: { family: "Georama", style: "Regular" } }],
    loadFontAsync: async () => {},
  };
}

const pageOf = (figma, name) => figma.root.children.find((page) => page.name === name);
const setOf = (figma, name) => pageOf(figma, "Button").children.find((node) => node.name === name);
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
  assert.deepEqual(report.sets.map(({ name, variants }) => [name, variants]), [["Button Base", 100], ["Button Outline", 100], ["Button Ghost", 100]]);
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

test("a second run changes nothing", async () => {
  const figma = fakeFigma();
  await applyLibrary(figma, library);
  const { created, changed, changes, same } = await applyLibrary(figma, library);
  assert.deepEqual([created, changed, changes], [0, 0, []]);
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

  const { created, changed, changes } = await applyLibrary(figma, library);
  assert.equal(created, 0);
  assert.deepEqual([...changes].sort(), [
    "Button Base: label text", "component:button/height: description", "label text: textCase",
    ...["clipsContent", "fills", "paddingLeft"].map((key) => `${variant.name}: ${key}`),
  ].sort());
  assert.equal(changed, changes.length);
  assert.equal(setOf(figma, "Button Base").children[0].id, id);
});

test("another setting changes the numbers, and every variant and variable stays the same one", async () => {
  const figma = fakeFigma();
  await applyLibrary(figma, library);
  const ids = async () => [...(await figma.variables.getLocalVariablesAsync()).filter(({ name }) => !name.startsWith("px ")).map(({ id }) => id),
    ...pageOf(figma, "Button").children.flatMap((set) => [set.id, ...set.children.map(({ id }) => id)])];
  const before = await ids();
  const { changes, unknown } = await applyLibrary(figma, renderLibrary(root, entries, { anchor: 34, difference: 0.16 }, ICONS));
  assert.deepEqual(await ids(), before);
  assert.ok(changes.length && changes.every((what) => what.startsWith("density:") || what.startsWith("scale:")), changes.join(", "));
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
  const { created, changed, unknown } = await applyLibrary(figma, library);
  assert.deepEqual([created, changed], [0, 0]);
  assert.deepEqual(unknown, ["size:object/mine", "Button Ghost: tone=loud, size=medium, state=default"]);
  assert.equal(setOf(figma, "Button Ghost").children.length, 101);
});
