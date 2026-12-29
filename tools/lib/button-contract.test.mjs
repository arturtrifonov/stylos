import test from "node:test";
import assert from "node:assert/strict";
import { fileURLToPath } from "node:url";
import { mkdtempSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createEngine } from "@stylos/engine";
import { loadRegistry } from "./registry.mjs";
import { loadSystemInputs } from "./engine-inputs.mjs";
import { defaultProject } from "./project.mjs";
import { renderLibrary } from "./figma-library.mjs";
import { renderCss } from "../build-components.mjs";

const root = fileURLToPath(new URL("../../", import.meta.url));
const entries = loadRegistry(root);
const { definition, engine } = loadSystemInputs(root);
const draft = defaultProject(root).draft.configuration;
const buttons = entries.filter(entry => entry.family === "Button");
const system = engine.resolve(draft);
const library = renderLibrary(root, entries, system);
const flat = engine.resolve({ ...draft, families: { Button: { corners: "round", shadow: "off" } } });

test("one Button edit reaches both sheets and both Figma sets, while anatomy remains local", t => {
  const temp = mkdtempSync(join(tmpdir(), "stylos-buttons-"));
  t.after(() => rmSync(temp, { recursive: true, force: true }));
  const dir = "docs/components";
  for (const kind of ["families", "registry"]) mkdirSync(join(temp, dir, kind), { recursive: true });
  for (const file of ["families/button.yaml", "registry/button.yaml", "registry/button-icon.yaml"]) {
    const source = readFileSync(join(root, dir, file), "utf8");
    writeFileSync(join(temp, dir, file), source.replace('border: "border/default"', 'border: "border/danger"'));
  }
  const changed = loadRegistry(temp);
  const result = renderLibrary(root, entries.map(e => changed.find(c => c.id === e.id) ?? e), system);
  for (const entry of changed) {
    const outline = result.sets.find(s => s.name === entry.id + " Outline");
    assert.equal(outline.colors["base/default"].border, "color:border/danger");
    const css = renderCss(entry).split('.stylos-button-outline[data-tone="base"] {')[1].split("}")[0];
    assert.match(css, /border-color-default: var\(--stylos-color-border-danger\)/);
  }
  const path = join(temp, dir, "registry/button-icon.yaml");
  writeFileSync(path, readFileSync(path, "utf8").replace('shared: "Button"', 'shared: "Button"\n  icon: "element/icon"'));
  assert.throws(() => loadRegistry(temp), /Button owns/);
  const broken = structuredClone(definition);
  delete broken.families.Button.button.rows["base/primary/hover"];
  assert.throws(() => createEngine(broken), /Missing button decision/);
});

test("600 button variants agree on treatments, stable IDs, focus and elevation", () => {
  const ids = new Set();
  const noShadow = renderLibrary(root, entries, flat);
  for (const entry of buttons) {
    const sets = library.sets.filter(s => s.page === entry.id);
    assert.deepEqual(sets.map(s => s.name), entry.figma.sources.map(source => source.name));
    for (const set of sets) {
      const variant = entry.figma.sources.find(s => s.name === set.name).value;
      const without = noShadow.sets.find(s => s.name === set.name);
      const ring = set.parts.at(-1);
      assert.equal(ring.name, "focus");
      for (const tone of set.axes.tone) for (const size of set.axes.size) for (const state of set.axes.state) {
        const input = { axes: { size, variant, tone }, states: [state] };
        const key = tone + "/" + state;
        const row = set.colors[key];
        const active = engine.component(entry.id, { ...input, focused: true });
        ids.add(active.variant);
        const quiet = engine.component(entry.id, input, flat);
        assert.equal(quiet.variant, active.variant);
        assert.ok(!quiet.parts.includes("focus"));
        assert.equal(active.parts.includes("focus"), state !== "disabled");
        assert.equal(ring.onlyIn.state.includes(state), state !== "disabled");
        assert.equal(active.appearance.shadow, state === "disabled" || variant === "ghost" ? null : "elevation/1");
        assert.equal(row.shadow, active.appearance.shadow);
        assert.equal(quiet.appearance.shadow, null);
        assert.equal(without.colors[key].shadow, null);
        for (const [part, role] of Object.entries(active.appearance.colors)) assert.equal(row[part], role && "color:" + role);
        if (variant === "ghost") assert.equal(Boolean(row.fill), ["hover", "active"].includes(state));
        if (state === "disabled") assert.equal(row.text, "color:text/disabled");
      }
    }
    const pressed = engine.component(entry.id, { states: ["active", "hover"], focused: true });
    assert.equal(pressed.axes.state, "active");
    assert.ok(pressed.parts.includes("focus"));
  }
  assert.equal(ids.size, 600);
});

test("both glyphs follow the Object row at every density, with no overhang on the square", () => {
  const set = library.sets.find(s => s.name === "Button Icon Base");
  assert.equal(set.frame.height, "component:button icon/height");
  assert.equal(set.frame.width, set.frame.height);
  assert.equal(set.parts[0].size, "component:button icon/icon");
  assert.equal(set.parts[0].width, set.parts[0].size);
  assert.deepEqual(set.properties.map(p => p.name), ["is focused", "icon"]);
  assert.doesNotMatch(renderCss(buttons.find(b => b.id === "Button Icon")), /overhang|padding-inline|--stylos-dimension-size/);
  for (const [iconScale, expected] of [[undefined, 22], [90, 20], [100, 22], [110, 24]]) {
    const config = { ...draft, scale: { ...draft.scale, ...(iconScale && { iconScale }) }, corners: { round: true } };
    const { geometry } = engine.resolve(config);
    assert.equal(geometry.byDensity.regular.rows["object/icon"][2], expected);
    for (const { components, rows } of Object.values(geometry.byDensity)) {
      for (const group of ["button", "button icon"]) {
        assert.deepEqual(components[group + "/icon"].values, rows["object/icon"]);
        assert.deepEqual(components[group + "/height"].values, rows["object/height"]);
        assert.deepEqual(rows[group + "/round focus"], rows["object/height"].map(h => h / 2 + 2));
      }
    }
  }
});

test("text, standalone glyph, transparent background and small targets have distinct checks", () => {
  const { pairs } = definition.contrast;
  for (const [component, part, use] of [["Button", "text", "text"], ["Button Icon", "icon", "nonText"]]) {
    const samples = pairs.filter(p => p.component === component && p.part === part);
    assert.equal(samples.length, 60);
    assert.ok(samples.every(p => p.use === (p.at.state === "disabled" ? "info" : use)));
    assert.ok(samples.filter(p => p.at.variant === "ghost" && p.at.state === "default").every(p => p.surface === null));
  }
  const query = engine.queries(system);
  const targets = query.diagnose().findings.filter(f => f.id.startsWith("target/"));
  for (const group of ["button", "button icon"]) {
    assert.ok(targets.some(f => f.target === "compact/extra small/component/" + group + "/height" && f.action === "warn"));
  }
  const dependents = query.dependents("families/Button/shadow").nodes.map(n => n.id);
  for (const entry of buttons) {
    assert.ok(dependents.includes("component/" + entry.id + "/outline/shadow"));
    assert.ok(!dependents.includes("component/" + entry.id + "/ghost/shadow"));
  }
});
