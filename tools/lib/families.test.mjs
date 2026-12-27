import test from "node:test";
import assert from "node:assert/strict";
import { fileURLToPath } from "node:url";
import { createEngine } from "@stylos/engine";
import { measurementGroup } from "./version.mjs";
import { loadRegistry } from "./registry.mjs";
import { loadSystemInputs } from "./engine-inputs.mjs";
import { defaultProject } from "./project.mjs";
import { renderLibrary } from "./figma-library.mjs";
import { resolvePrepared } from "./setting.mjs";

const root = fileURLToPath(new URL("../../", import.meta.url));
const registry = loadRegistry(root);
const inputs = loadSystemInputs(root);
const { definition, engine } = inputs;
const draft = defaultProject(root).draft.configuration;

test("the release assigns every ID once and keeps one-member families", () => {
  const { families } = definition;
  assert.deepEqual(Object.values(families).flatMap(f => Object.keys(f.members)).sort(), registry.map(e => e.id).sort());
  assert.deepEqual(Object.keys(families.Button.members), ["Button", "Button Icon"]);
  assert.deepEqual(Object.keys(families["Button Inner"].members), ["Button Inner"]);
  assert.deepEqual(Object.keys(families.Divider.members), ["Divider"]);
  assert.notEqual(measurementGroup("Button Icon"), measurementGroup("Button"));
  assert.equal(measurementGroup("Input Text"), measurementGroup("Select"));
  const bad = structuredClone(definition);
  bad.families.Button.members.Select = bad.families.Input.members.Select;
  assert.throws(() => createEngine(bad), /duplicate family member/);
  const invalid = structuredClone(definition);
  invalid.families.Input.members.Select.model.parts[0].when = "guess";
  assert.throws(() => createEngine(invalid), /Invalid parts/);
  const empty = structuredClone(definition);
  empty.families.Divider.members = {};
  assert.throws(() => createEngine(empty), /Invalid family/);
  assert.throws(() => engine.component("Divider"), /No state model/);
});

test("a variant ID ignores display names, axis order and instance switches", () => {
  const before = engine.component("Button Icon", { axes: { size: "small", variant: "ghost" } });
  const renamed = structuredClone(definition);
  renamed.families.Button.members["Button Icon"].name = "Icon Button";
  const after = createEngine(renamed).component("Button Icon", { axes: { variant: "ghost", size: "small" }, focused: true });
  assert.equal(after.variant, before.variant);
  assert.equal(after.name, "Icon Button");
  assert.deepEqual(before.parts, ["icon"]);
  assert.deepEqual(after.parts, ["icon", "focus"]);
  assert.notEqual(engine.component("Button", { axes: { variant: "ghost", size: "small" } }).variant, after.variant);
  assert.notEqual(engine.component("Button Icon").variant, after.variant);
  assert.throws(() => engine.component("Button", { axes: { size: "giant" } }));
  assert.throws(() => engine.component("Button Icon", { filled: true }));
});

test("the common state model resolves priority, availability and parts on demand", () => {
  const args = { filled: true, clearable: true, axes: { validation: "error" } };
  const enabled = engine.component("Select", { ...args, states: ["focus", "hover"] });
  assert.equal(enabled.axes.state, "focus");
  assert.deepEqual(enabled.parts, ["leading icon", "value", "suffix text", "clear", "validation", "arrow"]);
  for (const state of ["disabled", "read only"]) {
    const field = engine.component("Select", { ...args, states: [state, "focus", "hover"] });
    assert.equal(field.axes.validation, "off");
    assert.equal(field.axes.state, state);
    assert.deepEqual(field.parts, ["leading icon", "value", "suffix text"]);
  }
  assert.deepEqual(engine.component("Select", { clearable: true }).parts, ["leading icon", "placeholder", "suffix text", "arrow"]);
  assert.ok(!engine.component("Input Text", { filled: true }).parts.includes("arrow"));
  const button = engine.component("Button", { states: ["disabled", "active", "hover"], focused: true });
  assert.equal(button.axes.state, "disabled");
  assert.ok(!button.parts.includes("focus"));
  assert.throws(() => engine.component("Select", { states: ["active"] }));
  assert.throws(() => engine.component("Input Text", { clearable: true }));
});

test("only declared family settings are editable and the system setting remains independent", () => {
  for (const families of [null, [], { Missing: {} }, { Select: { corners: "scale" } },
    { "Button Icon": { shadow: "off" } }, { Input: { shadow: "off" } }, { Button: { padding: 2 } },
    { Button: { corners: null } }, { Tag: { corners: 1 } }, { Badge: { corners: "scale" } }, { Button: null }]) {
    assert.throws(() => engine.resolve({ ...draft, families }), /famil/i);
  }
  const system = engine.resolve({ ...draft, corners: { round: true }, families: { Input: { corners: "round" } } });
  const query = engine.queries(system);
  const consumers = query.dependents("corners/round").nodes.map(n => n.id);
  assert.ok(consumers.includes("regular/medium/component/button icon/radius"));
  assert.ok(!consumers.includes("regular/medium/component/input/radius"));
  const sources = query.trace("regular/medium/component/select/radius").nodes.map(n => n.id);
  for (const key of ["families/Input/corners", "regular/medium/row/object/round", "regular/medium/row/object/height"]) {
    assert.ok(sources.includes(key), key);
  }
  assert.ok(!sources.includes("corners/scale"));
  assert.equal(query.diagnose().findings.filter(f => f.action === "block").length, 0);
});

test("Round uses half the snapped height in each size and density, including reusable Figma bindings", () => {
  const project = resolvePrepared(inputs, { ...draft, families: { Input: { corners: "round" }, Button: { corners: "round" } } });
  const { collections } = renderLibrary(root, registry, project);
  for (const level of ["object", "element"]) {
    const key = level + "/round";
    const variable = collections.size.variables[key];
    assert.deepEqual(variable.scopes, ["CORNER_RADIUS"]);
    for (const [s, size] of collections.size.modes.entries()) {
      const row = collections.density.variables[variable.values[s].slice("density:".length)];
      for (const [i, density] of collections.density.modes.entries()) {
        const { rows } = project.geometry.byDensity[density];
        const expected = rows[level + "/height"][project.geometry.sizes.indexOf(size)] / 2;
        assert.deepEqual(collections.scale.variables[row.values[i].slice("scale:".length)].values, [expected]);
      }
    }
  }
  assert.deepEqual(project.geometry.byDensity.regular.rows["object/round"], [12, 16, 20, 24, 28]);
  assert.deepEqual(project.geometry.byDensity.compact.rows["button/round focus"], [12, 14, 18, 22, 26]);
  assert.deepEqual(collections.component.variables["input/radius"].values, ["size:object/round"]);
  assert.equal(collections.component.variables["text area/radius"].code, "var(--stylos-input-radius)");
  assert.deepEqual(collections.component.variables["text area/radius"].values, ["size:object/round"]);
  assert.deepEqual(collections.component.variables["button inner/radius"].values, ["radius:round"]);
  assert.match(project.css, /--stylos-input-radius: var\(--stylos-object-round\)/);
  assert.equal(engine.resolve(draft).geometry.bindings.input.radius, "radius/medium");
});

test("migration preserves pins and refuses to discard a conflicting sibling's choice", () => {
  const legacy = { ...draft, corners: { round: true, overrides: { "Input Text": "round", Select: "round", Tag: "scale" } } };
  const { configuration } = engine.migrateV2(legacy);
  assert.deepEqual(configuration.families, { Input: { corners: "round" }, Tag: { corners: "scale" } });
  assert.deepEqual(configuration.corners, { round: true });
  assert.equal(legacy.corners.overrides.Select, "round");
  assert.throws(() => engine.migrateV2(legacy, { Input: "scale" }), /resolutions/);
  delete legacy.corners.overrides.Select;
  assert.throws(() => engine.migrateV2(legacy), /Input Text=round, Select=inherit/);
  assert.throws(() => engine.migrateV2({ ...draft, corners: { overrides: { Badge: "scale" } } }), /Badge/);
  assert.throws(() => engine.migrateV2({ ...draft, families: {} }), /families/);
});
