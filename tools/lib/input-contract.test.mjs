import test from "node:test";
import assert from "node:assert/strict";
import { fileURLToPath } from "node:url";
import { cpSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createEngine } from "@stylos/engine";
import { loadRegistry } from "./registry.mjs";
import { loadSystemInputs } from "./engine-inputs.mjs";
import { defaultProject } from "./project.mjs";
import { renderLibrary } from "./figma-library.mjs";
import { resolvePrepared } from "./setting.mjs";
import { renderCss } from "../build-components.mjs";

const root = fileURLToPath(new URL("../../", import.meta.url));
const registry = loadRegistry(root);
const inputs = loadSystemInputs(root);
const { definition, engine } = inputs;
const draft = defaultProject(root).draft.configuration;
const ids = ["Input Text", "Select"];

test("one field edit reaches both recipes and a member cannot override it", t => {
  const temp = mkdtempSync(join(tmpdir(), "stylos-fields-"));
  t.after(() => rmSync(temp, { recursive: true, force: true }));
  const dir = "docs/components";
  for (const file of ["families/input.yaml", "registry/input-text.yaml", "registry/select.yaml"]) {
    cpSync(join(root, dir, file), join(temp, dir, file));
  }
  const edit = (file, before, after) => {
    const path = join(temp, dir, file);
    writeFileSync(path, readFileSync(path, "utf8").replace(before, after));
  };
  edit("families/input.yaml", '"border/default"', '"border/danger"');
  const changed = loadRegistry(temp);
  const entries = registry.map(e => changed.find(c => c.id === e.id) ?? e);
  const library = renderLibrary(root, entries);
  for (const entry of changed) {
    assert.match(renderCss(entry), /border-color: var\(--stylos-color-border-danger\)/);
    assert.equal(library.sets.find(s => s.name === entry.id).colors["default/off"].border, "color:border/danger");
  }
  edit("registry/select.yaml", 'shared: "Input"', 'shared: "Input"\n  padding: "space/100"');
  assert.throws(() => loadRegistry(temp), /Input owns/);
  const bad = structuredClone(definition);
  delete bad.families.Input.field.rows["focus/error"];
  assert.throws(() => createEngine(bad), /Missing field decision/);
});

test("Input decisions, Figma parts and diagnostics agree for all sizes and states", () => {
  const project = resolvePrepared(inputs, draft);
  const library = renderLibrary(root, registry, project);
  for (const id of ids) {
    const set = library.sets.find(s => s.name === id);
    const variants = new Set();
    const pairs = definition.contrast.pairs.filter(p => p.component === id);
    for (const state of ["default", "hover", "focus", "read only", "disabled"]) {
      const editable = !["read only", "disabled"].includes(state);
      for (const request of ["off", "error", "warning", "success"]) {
        const validation = editable ? request : "off";
        const mark = { error: "error", warning: "warning", success: "check_circle" }[validation] ?? null;
        const key = `${state}/${validation}`;
        const colors = set.colors[key];
        assert.equal(colors.sign, mark);
        assert.equal(colors.label.validation, ["error", "warning"].includes(validation) ? validation : "off");
        assert.equal(colors.label.state, state === "disabled" ? "disabled" : "default");
        const visible = pairs.filter(p => p.at.state === state && p.at.validation === request);
        assert.equal(visible.length > 0, request === validation);
        if (request === validation) {
          assert.equal(visible.some(p => p.part === "arrow"), id === "Select" && editable);
          assert.equal(visible.some(p => p.part === "validation"), !!mark);
          assert.equal("color:" + visible.find(p => p.part === "border").ink, colors.border);
        }
        for (const size of set.axes.size) for (const filled of [false, true]) for (const clearable of [false, true]) {
          const field = engine.component(id, { states: [state], axes: { size, validation: request }, filled, ...(id === "Select" && { clearable }) });
          variants.add(field.variant);
          assert.equal(field.axes.validation, validation);
          const parts = set.parts[1].parts.filter(part =>
            (part.shownBy !== "has clear button" || clearable) &&
            Object.entries(part.onlyIn ?? {}).every(([axis, choices]) => choices.includes(field.axes[axis])));
          assert.deepEqual(field.parts, parts.map(p => p.name));
          assert.equal(field.parts.includes("clear"), id === "Select" && editable && filled && clearable);
          assert.equal(field.parts.includes("placeholder"), !filled);
          assert.equal(field.appearance.shadow, colors.shadow);
          assert.deepEqual(field.appearance.label, colors.label);
          for (const [part, role] of Object.entries(field.appearance.colors)) {
            assert.equal(colors[part], role && "color:" + role);
          }
        }
      }
    }
    assert.equal(Object.keys(set.colors).length, 14);
    assert.equal(variants.size, 140);
  }
});

test("suppressing Input elevation preserves focus, validation, and other families", () => {
  const project = resolvePrepared(inputs, { ...draft, families: { Input: { shadow: "off" } } });
  assert.match(project.css, /--stylos-input-shadow: none/);
  assert.doesNotMatch(project.css, /--stylos-button-shadow: none/);
  const { sets } = renderLibrary(root, registry, project);
  const off = engine.queries(project);
  const normal = engine.queries(engine.resolve(draft));
  for (const id of ids) {
    const key = `component/${id}/shadow`;
    assert.ok(off.dependents("families/Input/shadow").nodes.some(node => node.id === key));
    assert.ok(normal.trace(key).nodes.some(node => node.id === "light/effect/elevation/1"));
    assert.ok(!off.trace(key).nodes.some(node => node.id === "light/effect/elevation/1"));
    const set = sets.find(s => s.name === id);
    for (const [key, row] of Object.entries(set.colors)) {
      const [state, validation] = key.split("/");
      const { appearance } = engine.component(id, { states: [state], axes: { validation } }, project);
      assert.equal(appearance.shadow, state === "focus" ? "focus/base" : null);
      assert.equal(row.shadow, appearance.shadow);
    }
    const { appearance } = engine.component(id, { states: ["hover", "focus"], axes: { validation: "error" } }, project);
    assert.equal(appearance.colors.border, "border/primary");
    assert.equal(appearance.colors.mark, "border/danger");
    assert.equal(appearance.label.validation, "error");
  }
});
