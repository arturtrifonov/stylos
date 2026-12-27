import test from "node:test";
import assert from "node:assert/strict";
import { fileURLToPath } from "node:url";
import { createEngine, previewOf } from "@stylos/engine";
import { loadSystemInputs } from "./engine-inputs.mjs";
import { prepareFigma, renderFigma } from "./figma-library.mjs";
import { loadRegistry } from "./registry.mjs";
import { defaultProject, publishRevision, restoreRevision, saveRevision } from "./project.mjs";
import { resolvePrepared } from "./setting.mjs";

const root = fileURLToPath(new URL("../../", import.meta.url));
const inputs = loadSystemInputs(root);
const { engine, definition } = inputs;
const draft = defaultProject(root).draft.configuration;
const prepared = prepareFigma(root, loadRegistry(root));
const resolve = (corners, scale = {}, families) => resolvePrepared(inputs, { ...draft, corners, families, scale: { ...draft.scale, ...scale } });
const names = ["extra small", "small", "medium", "large", "extra large"];
const radii = system => names.map(name => system.foundations.radius[name].value);

test("each Medium pixel selects one row across every density and size, including duplicate steps", () => {
  const expected = [
    [0, 0, 0, 0, 0], [1, 1, 1, 1, 1], [2, 2, 2, 2, 2], [2, 3, 3, 4, 4],
    [2, 3, 4, 5, 6], [2, 4, 5, 7, 8], [2, 4, 6, 8, 10], [2, 5, 7, 9, 12],
    [3, 5, 8, 11, 13], [3, 6, 9, 12, 15], [3, 7, 10, 13, 17], [4, 7, 11, 15, 18], [4, 8, 12, 16, 20],
  ];
  for (const [scale, row] of expected.entries()) {
    const system = resolve({ scale }, { spacing: scale % 2 ? -3 : 3 });
    assert.deepEqual(radii(system), row);
    assert.deepEqual(previewOf(system).corners, system.corners);
    const { collections, sets } = renderFigma(system, prepared);
    const css = system.css;
    for (const [i, name] of names.entries()) {
      assert.deepEqual(collections.radius.variables[name].values, [row[i]]);
      assert.ok(css.includes(`--stylos-radius-${name.replace(" ", "-")}: ${row[i]}px;`));
    }
    for (const { components } of Object.values(system.geometry.byDensity)) {
      for (const [id, index] of [["button", 2], ["select", 2], ["dropdown", 2], ["dropdown item", 1]]) {
        const key = id + "/radius";
        assert.deepEqual(components[key].values, Array(5).fill(row[index]));
        assert.deepEqual(collections.component.variables[key].values, ["radius:" + names[index]]);
      }
    }
    for (const set of sets.filter(s => ["Button", "Dropdown Item Default"].includes(s.page))) {
      const ring = set.parts.find(p => p.type === "ring");
      const button = set.page === "Button";
      assert.equal(ring.offset, button ? 2 : -2);
      assert.deepEqual(collections.radius.variables[ring.radius.slice(7)].values,
        [button ? scale + 2 : Math.max(0, row[1] - 2)]);
    }
  }
  assert.deepEqual(radii(resolve()), expected[6]);
  assert.equal(resolve().css, resolve({ scale: 6, round: false }).css);
});

test("Round and shadow choices belong to families and survive saving and reopening", async () => {
  const project = defaultProject(root);
  const corners = { scale: [0, 0, 3.5, 5, 21], round: true };
  const families = { Input: { corners: "scale" }, Button: { corners: "inherit", shadow: "off" }, Tag: { corners: "round" } };
  Object.assign(project.draft.configuration, { corners, families });
  const saved = saveRevision(root, project);
  const { output, project: published } = await publishRevision(root, saved);
  const restored = restoreRevision(published, 1).draft.configuration;
  assert.deepEqual(restored.families, families);
  assert.deepEqual(restored.corners, corners);
  const { css, library: { sets, collections } } = output;
  assert.match(css, /--stylos-button-radius: var\(--stylos-object-round\)/);
  assert.match(css, /--stylos-input-radius: var\(--stylos-radius-medium\)/);
  assert.doesNotMatch(css, /--stylos-(select|dropdown)-radius:/);
  assert.match(css, /--stylos-button-shadow: none/);
  const field = name => sets.find(s => s.name === name).parts.find(p => p.name === "field");
  assert.equal(field("Select").radius, "component:select/radius");
  assert.equal(field("Input Text").radius, "component:input/radius");
  for (const key of ["select", "input", "text area", "input search"]) {
    assert.deepEqual(collections.component.variables[key + "/radius"].values, ["radius:medium"]);
  }
  const button = sets.find(s => s.page === "Button");
  assert.ok(Object.values(button.colors).every(c => c.shadow === null));
  const ring = button.parts.at(-1);
  assert.deepEqual(collections.radius.variables[ring.radius.slice(7)].values, ["size:button/round focus"]);
  const values = () => Object.fromEntries(Object.entries(engine.resolve(restored).geometry.byDensity.regular.components)
    .filter(([key]) => key.endsWith("/radius")).map(([key, c]) => [key.split("/")[0], c.values[2]]));
  const on = { button: 20, "button inner": 1000, badge: 1000, "button icon": 20, tag: 1000, "tag interactive": 1000,
    input: 3.5, "input search": 3.5, "text area": 3.5, select: 3.5, dropdown: 3.5, "dropdown item": 0 };
  assert.deepEqual(values(), on);
  restored.corners.round = false;
  assert.deepEqual(values(), { ...on, button: 3.5, "button icon": 3.5 });
  assert.equal(published.revisions[0].configuration.corners.round, true);
  assert.equal(resolve({ scale: [0, 0, 0, 0, 0] }).foundations.radius.round.value, 1000);
  assert.equal(resolve({ scale: [2, 2, 2, 2, 2] }).foundations.radius.zero.value, 0);
});

test("a pinned scale changes dependencies even at an identical radius", () => {
  const query = engine.queries(resolve());
  const pinned = resolve({}, {}, { Button: { corners: "scale" } });
  assert.ok(query.compare(pinned).changes.some(c => c.id === "families/Button/corners"));
  const sources = system => engine.queries(system).trace("corners/button/focus").nodes.map(n => n.id);
  assert.ok(sources(resolve()).includes("corners/round"));
  assert.ok(!sources(pinned).includes("corners/round"));
  assert.ok(sources(pinned).includes("border/width/thick"));
  assert.ok(sources(pinned).includes("corners/scale"));
  assert.ok(!sources(resolve({ round: true })).includes("corners/scale"));
});

test("invalid settings and drift in the release contract fail before generation", () => {
  for (const scale of [-1, 13, 1.5, "6", null, [], [1, 2, 3, 4], [1, 2, 3, 4, 5, 6],
    [-1, 0, 0, 0, 0], [1, 2, 3, 2, 5], [1, 2, 3, 4, Infinity], [1, 2, NaN, 4, 5]]) {
    assert.throws(() => resolve({ scale }), /corners.scale/);
  }
  for (const overrides of [{ Button: "big" }, { Missing: "inherit" }, { Dropdown: "round" },
    { "Dropdown Item Default": "round" }, { "Button Inner": "scale" }, { Badge: "scale" }, []]) {
    assert.throws(() => resolve({ overrides }), /corners.overrides/);
  }
  for (const setting of [null, { spacing: 1 }, { round: 1 }]) assert.throws(() => resolve(setting), /corners/);
  const bad = structuredClone(definition);
  bad.corners.Button.step = "large";
  assert.throws(() => createEngine(bad), /Invalid corner rule/);
});
