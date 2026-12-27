import test from "node:test";
import assert from "node:assert/strict";
import { geometryLab, projectVariables } from "./geometry.mjs";
import { bindings, levels, resolveMatrix, shifts } from "./matrix.mjs";

const { resolve, release } = geometryLab();
const standard = { anchor: 40, difference: 0.2 };
const scales = release.anchors.flatMap(anchor => release.differences.map(difference => ({ anchor, difference })));
const subsets = [["regular"], ["regular", "compact"], ["regular", "spacious"], release.densities];

test("a project moves families and cannot tune a component or one axis separately", () => {
  for (const [padding, expected] of [[-1, [8, 10, 16]], [0, [10, 12, 20]], [1, [12, 16, 24]]]) {
    const row = resolve({ ...standard, padding }).regular.medium;
    assert.deepEqual(["table", "select", "button"].map(id => row[bindings[id].padding]), expected);
    assert.equal(row["object/height"], 40);
    assert.equal(row["between/inline"], 10);
    assert.equal(row["between/block"], 4);
  }
  for (const bad of [{ padding: 2 }, { gap: 0.5 }, { gap: "1" }, { itemBlock: 800 }, { button: {} },
    { proportions: { controlText: 0.55 } }, { sizes: ["small", "large"] }, { sizes: ["medium", "extra large"] },
    { densities: ["compact"] }, { densities: ["regular", "regular"] }]) {
    assert.throws(() => resolve({ ...standard, ...bad }));
  }
});

test("2,430 contexts preserve spacing order, common alignment, nesting and independent families", () => {
  let checked = 0;
  for (const scale of scales) {
    const normal = resolve(scale);
    for (const padding of shifts) for (const gap of shifts) {
      const matrix = resolve({ ...scale, padding, gap });
      const inside = resolve({ ...scale, padding });
      const outside = resolve({ ...scale, gap });
      for (const mode of release.densities) for (const [index, size] of release.sizes.entries()) {
        const row = matrix[mode][size];
        for (const [key, value] of Object.entries(row)) {
          assert.ok(Number.isFinite(value) && value >= 0, key);
          assert.equal(value, (key.startsWith("between/") ? outside : inside)[mode][size][key], key);
          if (index) assert.ok(value >= matrix[mode][release.sizes[index - 1]][key] ||
            ["row/inset", "object/air"].includes(key), key);
        }
        for (const [i, key] of levels.entries()) {
          assert.equal(row[key], normal[mode][size][key]);
          if (i) assert.ok(row[key] < row[levels[i - 1]]);
        }
        assert.equal(row["padding/column"], matrix[mode].medium["padding/column"]);
        assert.ok(row["padding/tight"] < row["padding/regular"] && row["padding/regular"] < row["padding/wide"]);
        assert.equal(row["padding/regular"], release.border + row["panel/inside"] + row["row/inline"]);
        assert.ok(row["row/block"] <= row["row/inline"]);
        assert.ok(row["between/block"] <= row["between/inline"]);
        assert.ok(row["row/inline"] >= row["icon/overhang"]);
        assert.equal(row["object/air"] * 2 + row["element/height"], row["object/height"]);
        if (index && mode === "compact") {
          const earlier = matrix.regular[release.sizes[index - 1]];
          for (const key of Object.keys(row)) if (key !== "padding/column") assert.equal(row[key], earlier[key], key);
        }
        checked++;
      }
    }
  }
  assert.equal(checked, 2430);
});

test("measure the existing discrepancy before deriving a shared guide", () => {
  let drift = 0, includingStroke = 0;
  for (const scale of scales) {
    const matrix = resolve(scale);
    const { legacy } = release.settings[scale.anchor + "/" + scale.difference];
    for (const mode of release.densities) release.sizes.forEach((size, i) => {
      const { side, item } = legacy[i - 2 + release.shifts[mode]];
      const x = matrix[mode][size]["padding/regular"];
      if (side + item !== x) drift++;
      if (side + item + release.border !== x) includingStroke++;
    });
  }
  assert.deepEqual([drift, includingStroke], [152, 186]);
});

test("size windows and density selection do not recalculate retained cells", () => {
  const snapshot = JSON.parse(JSON.stringify(release));
  let count = 0;
  for (const scale of scales) {
    const full = resolve(scale);
    for (const densities of subsets) for (let first = 0; first <= 2; first++) for (let end = 3; end <= 5; end++) {
      const sizes = release.sizes.slice(first, end);
      const data = resolveMatrix(snapshot, { ...scale, densities, sizes });
      assert.deepEqual(Object.keys(data).sort(), [...densities].sort());
      for (const mode of densities) {
        assert.deepEqual(Object.keys(data[mode]), sizes);
        for (const size of sizes) assert.deepEqual(data[mode][size], full[mode][size]);
      }
      count++;
    }
  }
  assert.equal(count, 648);
});

function variables(css, selector) {
  const start = css.indexOf(selector + " {");
  assert.notEqual(start, -1, selector);
  return Object.fromEntries([...css.slice(start, css.indexOf("}", start))
    .matchAll(/(--[\w-]+): ([^;]+);/g)].map(([, key, value]) => [key, value]));
}

test("CSS and Figma variable data carry only the selected size and density modes", () => {
  for (const scale of scales) for (const densities of subsets) {
    const choices = { ...scale, densities, sizes: ["small", "medium", "large"], gap: 1, padding: -1 };
    const data = resolve(choices);
    const { collections, css } = projectVariables(data, choices);
    const { scale: numbers, density, size, component } = collections;
    assert.deepEqual(size.modes, ["medium", "small", "large"]);
    assert.equal(density.modes[0], "regular");
    assert.deepEqual(Object.keys(collections), ["component", "size", "density", "scale"]);
    assert.doesNotMatch(css, /extra-small|extra-large|data-padding|data-gap/);
    for (const [d, mode] of density.modes.entries()) {
      const steps = variables(css, `[data-density="${mode}"]`);
      for (const [s, name] of size.modes.entries()) {
        const rows = variables(css, `[data-size="${name}"]`);
        for (const [id, fields] of Object.entries(bindings)) for (const [key, role] of Object.entries(fields)) {
          const target = component.variables[id + "/" + key].values[0];
          const row = size.variables[target.slice(5)];
          const step = density.variables[row.values[s].slice(8)].values[d];
          const px = numbers.variables[step.slice(6)].values[0];
          assert.equal(px, data[mode][name][role]);
          assert.equal(steps[rows[row.code.slice(4, -1)].slice(4, -1)], px + "px");
        }
      }
    }
  }
});
