import test from "node:test";
import assert from "node:assert/strict";
import { geometryLab } from "./geometry.mjs";
import { allSettings, buildLadder, componentRows, SIZES } from "../lib/version.mjs";

const { resolve, density, base } = geometryLab();
const settings = allSettings(density);
const regular = { anchor: 40, difference: 0.2 };
const profile = {
  proportions: { element: 0.6, actionText: 0.45, controlText: 0.4 },
  spacing: { steps: { 1000: 14 }, roles: { actionInline: 1200, itemBlock: 700, betweenActions: 1000, betweenItems: 500 } },
};

test("no choices reproduce every existing component property in all 270 size contexts", () => {
  const { system } = density;
  for (const setting of settings) {
    const { data, findings } = resolve(setting);
    assert.deepEqual(findings, []);
    const ladder = buildLadder(base, { ...setting, system });
    for (const [mode, shift] of system.densities) {
      const current = componentRows(base, system, { ...setting, ladder, shift });
      for (const [name, { values }] of current) {
        assert.deepEqual(SIZES.map(size => data[mode][size][name]), values, name);
      }
    }
  }
});

test("identical values can inherit or move separately by purpose and axis", () => {
  const read = roles => resolve(regular, { spacing: { roles } }).data.regular.medium;
  const before = read({});
  assert.equal(before["button/padding"], 20);
  assert.equal(before["dropdown/band gap"], 10);
  assert.equal(before["button/gap"], 6);
  for (const [role, field, step, expected] of [
    ["actionInline", "button/padding", 1200, 16],
    ["itemBlock", "dropdown item/padding block", 700, 8],
    ["panelInline", "dropdown/padding", 500, 6],
    ["panelStart", "dropdown/padding start", 500, 6],
    ["betweenItems", "dropdown/gap", 500, 6],
    ["betweenActions", "dropdown/band gap", 1000, 12],
  ]) assert.deepEqual(read({ [role]: step }), { ...before, [field]: expected });
  const shifted = read({ iconToText: 700 });
  assert.equal(shifted["dropdown item/padding block"], 6);
  for (const id of ["button", "input", "dropdown item"]) assert.equal(shifted[id + "/gap"], 8);
  assert.equal(read({ textLines: [100, 200, 300, 400, 500] })["label/gap"], 4);
  const larger = resolve(regular, { spacing: { steps: { 1000: 14 } } }).data.regular.medium;
  assert.equal(larger["input/padding"], 14);
  assert.equal(larger["dropdown/band padding"], 14);
  assert.equal(larger["button/padding"], 20);
  assert.deepEqual(read({}), before);
});

function variables(css, selector) {
  const start = css.indexOf(selector + " {");
  assert.notEqual(start, -1, selector);
  return Object.fromEntries([...css.slice(start, css.indexOf("}", start))
    .matchAll(/(--[\w-]+): ([^;]+);/g)].map(([, key, value]) => [key, value]));
}

test("a saved profile gives matching CSS and Figma variables across 72 project settings", () => {
  const saved = JSON.stringify(profile);
  for (const setting of settings) {
    const full = resolve(setting, profile);
    for (const extra of [[], ["compact"], ["spacious"], ["compact", "spacious"]]) {
      const densities = ["regular", ...extra];
      const { collections, data, findings, css } = resolve({ ...setting, densities }, JSON.parse(saved));
      assert.deepEqual(findings, []);
      const { scale, density, size, component } = collections;
      assert.deepEqual(density.modes, densities);
      assert.deepEqual(Object.keys(data), densities);
      for (const [d, mode] of density.modes.entries()) {
        assert.deepEqual(data[mode], full.data[mode]);
        const steps = variables(css, `[data-density="${mode}"]`);
        for (const [s, name] of size.modes.entries()) {
          const rows = variables(css, `[data-size="${name}"]`);
          for (const [property, value] of Object.entries(data[mode][name])) {
            const target = component.variables[property].values[0];
            if (target.startsWith("radius:")) continue;
            const row = target.startsWith("size:") ? size.variables[target.slice(5)] : null;
            const ref = row ? row.values[s] : target;
            const number = density.variables[ref.slice(8)].values[d];
            assert.equal(typeof number === "number" ? number : scale.variables[number.slice(6)].values[0], value, property);
            if (row?.code) {
              const variable = rows[row.code.slice(4, -1)];
              assert.equal(steps[variable.slice(4, -1)], value + "px", property);
            }
          }
        }
      }
    }
  }
  assert.equal(JSON.stringify(profile), saved);
});

test("rounding creates a negative inset in three contexts even with a larger icon ratio", () => {
  const cases = [];
  for (const setting of settings) {
    const { findings, data } = resolve(setting, { proportions: { element: 0.56, controlText: 0.55 } });
    for (const { mode, size, value, reason } of findings) {
      const row = data[mode][size];
      assert.equal(reason, "negative text inset");
      assert.deepEqual([row["button/height"], row["dropdown item/icon"], row["dropdown item/text"], value], [62, 34, 36, -1]);
      cases.push([setting.anchor, setting.difference, mode, size]);
    }
  }
  assert.deepEqual(cases, [[42, 0.16, "spacious", "extra large"], [44, 0.2, "regular", "extra large"], [44, 0.2, "spacious", "large"]]);
});

test("unusual spacing can be previewed, while unresolvable choices are explicit errors", () => {
  const unusual = resolve(regular, { spacing: { roles: { actionInline: 2000, betweenActions: 300 } } });
  assert.equal(unusual.data.regular.medium["button/padding"], 24);
  assert.equal(unusual.data.regular.medium["dropdown/band gap"], 4);
  assert.deepEqual(unusual.findings, []);
  for (const bad of [{ proportions: { element: NaN } }, { spacing: { steps: { 1000: 16 } } },
    { spacing: { roles: { unknown: 700 } } }, { spacing: { roles: { itemBlock: 2800 } } },
    { spacing: { roles: { betweenActions: [100, 300, 200, 400, 500] } } }]) {
    assert.throws(() => resolve(regular, bad));
  }
});
