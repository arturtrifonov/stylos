import test from "node:test";
import assert from "node:assert/strict";
import { geometryLab, projectVariables } from "./geometry.mjs";
import { spaceAt, spaceScale } from "@stylos/engine";
import { bindings, iconScales, levels, resolveMatrix, shifts } from "./matrix.mjs";

const { resolve, release } = geometryLab();
const standard = { anchor: 40, difference: 0.2 };
const scales = release.anchors.flatMap(anchor => release.differences.map(difference => ({ anchor, difference })));
const subsets = [["regular"], ["regular", "compact"], ["regular", "spacious"], release.densities];

test("one offset moves all distances, preserving sizes and direct bindings", () => {
  for (const [spacing, expected] of [
    [-3, [9, 10, 17, 5, 9, 3]], [-2, [9, 11, 18, 5, 9, 4]], [-1, [10, 11, 19, 6, 10, 4]],
    [0, [10, 12, 20, 6, 10, 4]],
    [1, [11, 13, 21, 6, 11, 4]], [2, [11, 13, 22, 7, 11, 4]], [3, [12, 14, 23, 7, 12, 5]],
  ]) {
    const row = resolve({ ...standard, spacing }).regular.medium;
    assert.deepEqual([bindings.table.padding, bindings.select.padding, bindings.button.padding, bindings.button.gap,
      bindings.actions.gap, bindings.panel.gap].map(key => row[key]), expected);
    assert.equal(row["object/height"], 40);
    assert.equal(row["object/icon"], 22);
  }
  for (const bad of [{ padding: 1 }, { gap: 1 }, { spacing: 4 }, { spacing: -4 }, { spacing: 0.5 }, { spacing: "1" },
    { itemBlock: 800 }, { button: {} }, { iconRatio: 0.55 },
    { icons: { main: 55, small: 45 } }, { iconScale: null }, { iconScale: 105 }, { iconScale: "90" }, { iconScale: 0 },
    { proportions: { controlText: 0.55 } },
    { sizes: ["small", "large"] }, { sizes: ["medium", "medium"] },
    { densities: ["compact"] }, { densities: ["regular", "regular"] }]) {
    assert.throws(() => resolve({ ...standard, ...bad }));
  }
});

test("fit a shared ladder before shifting, with explicit support for its edges", () => {
  const definition = { reference: 40, steps: [10, 12], allowed: [4, 8, 10, 12, 14] };
  const scale = spaceScale(definition, 36);
  assert.deepEqual(scale, [8, 10, 12, 14]);
  assert.equal(spaceAt(scale, 0, -1, -1), 8);
  assert.equal(spaceAt(scale, 1, 1, 1), 13);
  assert.equal(spaceAt(scale, 1, -1, 1), 8);
  assert.equal(spaceAt([1, 2], 1, 1), undefined);
  assert.throws(() => spaceAt(scale, -1, 0));
  assert.throws(() => spaceScale({ ...definition, steps: [10, 10] }, 40));
  assert.throws(() => spaceScale(definition, NaN));
});

test("5,670 contexts preserve spacing order, common alignment and container dimensions", () => {
  let checked = 0;
  for (const scale of scales) {
    const normal = resolve(scale);
    for (const spacing of shifts) for (const iconScale of iconScales) {
      const matrix = resolve({ ...scale, spacing, iconScale });
      for (const mode of release.densities) for (const [index, size] of release.sizes.entries()) {
        const row = matrix[mode][size];
        for (const [key, value] of Object.entries(row)) {
          assert.ok(Number.isFinite(value) && value >= 0, key);
          if (key in release.runs) {
            assert.ok(spacing * (value - normal[mode][size][key]) >= 0, key);
            if (index) assert.ok(value >= matrix[mode][release.sizes[index - 1]][key], key);
          }
        }
        for (const [i, key] of levels.entries()) {
          assert.equal(row[key], normal[mode][size][key]);
          if (i) assert.ok(row[key] < row[levels[i - 1]]);
        }
        assert.equal(row["space/800"], matrix[mode].medium["space/800"]);
        assert.equal(row["object/padding/1000"], release.border + row["panel/inside"] + row["row/inline"]);
        assert.ok(row["row/block"] <= row["row/inline"]);
        assert.ok(row["row/inline"] >= row["icon/overhang"]);
        assert.equal(row["object/air"] * 2 + row["object/icon"], row["object/height"]);
        if (index && mode === "compact") {
          const earlier = matrix.regular[release.sizes[index - 1]];
          for (const key of Object.keys(row)) {
            const run = release.runs[key];
            if (run && (!Array.isArray(run) || release.steps.indexOf(run[index]) - release.steps.indexOf(run[index-1]) !== 1)) continue;
            assert.equal(row[key], earlier[key], key);
          }
        }
        checked++;
      }
    }
  }
  assert.equal(checked, 5670);
});

test("a repeated run follows project spacing without changing its size pattern", () => {
  for (const [spacing, expected] of [[-3,[2,3,3,3,3]],[0,[2,3,3,4,4]],[3,[2,3,3,5,5]]]) {
    const data = resolve({ ...standard, spacing });
    assert.deepEqual(Object.values(data.regular).map(r => r["gap/text lines"]), expected);
  }
});

test("the extra steps cover every named distance without changing the release ladder", () => {
  for (const { spaces } of Object.values(release.settings)) {
    assert.deepEqual(spaces.slice(-3), [48, 52, 56]);
    assert.equal(spaces.at(-4), release.releaseSpaceMax);
    for (const density of Object.values(release.shifts)) for (const spacing of shifts) {
      assert.ok(Number.isFinite(spaceAt(spaces, release.steps.length - 1, density, spacing)));
    }
  }
  const largest = resolve({ anchor: 48, difference: 0.2, spacing: 3 }).spacious["extra large"];
  assert.equal(largest[bindings.button.padding], 46);
  assert.throws(() => spaceAt([1, 2], 0, 0, 4));
});

test("one icon scale, two levels and a parent-sized clear action", () => {
  for (const [iconScale, expected] of [[100, [22,18]], [undefined, [22,18]], [90, [20,16]], [110, [24,20]]]) {
    const row = resolve({ ...standard, iconScale }).regular.medium;
    assert.deepEqual([row[bindings.button.icon], row[bindings.tag.icon]], expected);
    assert.equal(row[bindings.select.icon], expected[0]);
    assert.equal(row[bindings.input.icon_secondary], expected[1]);
    assert.equal(row[bindings.select.icon_secondary], expected[1]);
    assert.equal(row["element/height"], 26);
    assert.equal(row["primitive/height"], 18);
    assert.ok(!("primitive/icon" in row));
    assert.equal(row["row/height"], expected[0] + 12);
  }
  const xs = resolve(standard).compact["extra small"];
  assert.deepEqual([xs["object/height"], xs["object/icon"], xs["element/height"], xs["element/icon"]], [20,12,12,10]);
});

test("apply the project multiplier before rounding each level once", () => {
  let checked = 0;
  for (const scale of scales) for (const iconScale of iconScales) {
    const matrix = resolve({ ...scale, iconScale });
    for (const mode of release.densities) for (const size of release.sizes) {
      const row = matrix[mode][size];
      const object = row["object/height"];
      // All tested icons fit the uninterrupted even part of the ladder.
      assert.equal(row["object/icon"], 2 * Math.round(object * 55 * iconScale / 20000));
      assert.equal(row["element/icon"], 2 * Math.round(object * 45 * iconScale / 20000));
      assert.equal(row["element/icon"], row["object/icon secondary"]);
      assert.ok(row["element/icon"] < row["element/height"]);
      assert.ok(row["element/icon"] < row["object/icon"]);
      assert.ok(row["object/icon"] < object);
      checked++;
    }
  }
  assert.equal(checked, 810);
});

test("measure the existing discrepancy before deriving a shared guide", () => {
  let drift = 0, includingStroke = 0;
  for (const scale of scales) {
    const matrix = resolve(scale);
    const { legacy } = release.settings[scale.anchor + "/" + scale.difference];
    for (const mode of release.densities) release.sizes.forEach((size, i) => {
      const { side, item } = legacy[i - 2 + release.shifts[mode]];
      const x = matrix[mode][size]["object/padding/1000"];
      if (side + item !== x) drift++;
      if (side + item + release.border !== x) includingStroke++;
    });
  }
  assert.deepEqual([drift, includingStroke], [152, 186]);
});

test("all 16 size selections and density subsets preserve retained cells", () => {
  const snapshot = JSON.parse(JSON.stringify(release));
  let count = 0;
  for (const scale of scales) {
    const full = resolve(scale);
    for (const densities of subsets) for (let mask = 0; mask < 2 ** release.sizes.length; mask++) {
      const sizes = release.sizes.filter((_, i) => mask & (1 << i));
      if (!sizes.includes("medium")) continue;
      const data = resolveMatrix(snapshot, { ...scale, densities, sizes });
      assert.deepEqual(Object.keys(data).sort(), [...densities].sort());
      for (const mode of densities) {
        assert.deepEqual(Object.keys(data[mode]), sizes);
        for (const size of sizes) assert.deepEqual(data[mode][size], full[mode][size]);
      }
      count++;
    }
  }
  assert.equal(count, 1152);
});

function variables(css, selector) {
  const start = css.indexOf(selector + " {");
  assert.notEqual(start, -1, selector);
  return Object.fromEntries([...css.slice(start, css.indexOf("}", start))
    .matchAll(/(--[\w-]+): ([^;]+);/g)].map(([, key, value]) => [key, value]));
}

test("CSS and Figma variable data carry only the selected size and density modes", () => {
  for (const scale of scales) for (const densities of subsets) {
    const choices = { ...scale, densities, sizes: ["small", "medium", "large"], spacing: 3, iconScale: 110 };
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
