import test from "node:test";
import assert from "node:assert/strict";
import { geometryLab, projectVariables } from "./geometry.mjs";
import { spaceAt, spaceScale } from "@stylos/engine";
import { bindings, iconControls, levels, resolveMatrix, shifts } from "./matrix.mjs";

const { resolve, release } = geometryLab();
const standard = { anchor: 40, difference: 0.2 };
const scales = release.anchors.flatMap(anchor => release.differences.map(difference => ({ anchor, difference })));
const subsets = [["regular"], ["regular", "compact"], ["regular", "spacious"], release.densities];

test("one offset moves all distances, preserving sizes and direct bindings", () => {
  for (const [spacing, expected] of [[-1, [8, 10, 16, 5, 8, 3]], [0, [10, 12, 20, 6, 10, 4]], [1, [12, 16, 24, 7, 12, 5]]]) {
    const row = resolve({ ...standard, spacing }).regular.medium;
    assert.deepEqual([bindings.table.padding, bindings.select.padding, bindings.button.padding, bindings.button.gap,
      bindings.actions.gap, bindings.panel.gap].map(key => row[key]), expected);
    assert.equal(row["object/height"], 40);
    assert.equal(row["object/icon"], 22);
  }
  for (const bad of [{ padding: 1 }, { gap: 1 }, { spacing: 2 }, { spacing: 0.5 }, { spacing: "1" },
    { itemBlock: 800 }, { button: {} }, { iconRatio: 0.55 },
    { icons: { main: 55 } }, { icons: { main: 55, small: 45, primitive: 35 } },
    { icons: { main: 66, small: 45 } }, { icons: { main: 55, small: 38 } },
    { icons: { main: "55", small: 45 } }, { icons: { main: 55, small: 45.5 } }, { proportions: { controlText: 0.55 } },
    { sizes: ["small", "large"] }, { sizes: ["medium", "extra large"] },
    { densities: ["compact"] }, { densities: ["regular", "regular"] }]) {
    assert.throws(() => resolve({ ...standard, ...bad }));
  }
});

test("fit a shared ladder before shifting, with explicit support for its edges", () => {
  const definition = { reference: 40, steps: [10, 12], allowed: [4, 8, 10, 12, 14] };
  const scale = spaceScale(definition, 36);
  assert.deepEqual(scale, [8, 10, 12, 14]);
  assert.equal(spaceAt(scale, 0, -1, -1), 8);
  assert.equal(spaceAt(scale, 1, 1, 1), 14);
  assert.equal(spaceAt(scale, 1, -1, 1), 10);
  assert.equal(spaceAt([1, 2], 1, 1), undefined);
  assert.throws(() => spaceAt(scale, -1, 0));
  assert.throws(() => spaceScale({ ...definition, steps: [10, 10] }, 40));
  assert.throws(() => spaceScale(definition, NaN));
});

test("3,240 contexts preserve spacing order, common alignment and container dimensions", () => {
  let checked = 0;
  for (const scale of scales) {
    const normal = resolve(scale);
    for (const spacing of shifts) for (const icons of [null, undefined, { main: 50, small: 40 }, { main: 65, small: 50 }]) {
      const matrix = resolve({ ...scale, spacing, icons });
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
  assert.equal(checked, 3240);
});

test("a repeated run follows project spacing without changing its size pattern", () => {
  for (const [spacing, expected] of [[-1,[1,2,2,3,3]],[0,[2,3,3,4,4]],[1,[3,4,4,5,5]]]) {
    const data = resolve({ ...standard, spacing });
    assert.deepEqual(Object.values(data.regular).map(r => r["gap/text lines"]), expected);
  }
});

test("main and small icons resolve independently from the object, without a nested primitive icon", () => {
  for (const [icons, expected] of [[null, [26,18]], [undefined, [22,18]], [{ main: 60, small: 45 }, [24,18]],
    [{ main: 55, small: 40 }, [22,16]], [{ main: 55, small: 50 }, [22,20]]]) {
    const row = resolve({ ...standard, icons }).regular.medium;
    assert.deepEqual([row[bindings.button.icon], row[bindings.tag.icon]], expected);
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

test("both icon controls round from the resolved object across every scale, size and density", () => {
  let checked = 0;
  for (const scale of scales) {
    for (let main = iconControls.main.min; main <= iconControls.main.max; main++) {
      for (let small = iconControls.small.min; small <= iconControls.small.max; small++) {
        const matrix = resolve({ ...scale, icons: { main, small } });
        for (const mode of release.densities) for (const size of release.sizes) {
          const row = matrix[mode][size];
          const object = row["object/height"];
          // The current slider range stays in the uninterrupted even part of the ladder.
          assert.equal(row["object/icon"], 2 * Math.round(object * main / 200));
          assert.equal(row["element/icon"], 2 * Math.round(object * small / 200));
          assert.equal(row["element/icon"], row["object/icon secondary"]);
          assert.ok(row["element/icon"] < row["element/height"]);
          assert.ok(row["object/icon"] < object);
          if (main === 55 && small === 45) {
            assert.ok(row["element/icon"] >= 10);
            assert.ok(row["element/icon"] < row["object/icon"]);
          }
          checked++;
        }
      }
    }
  }
  assert.equal(checked, 47520);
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
    const choices = { ...scale, densities, sizes: ["small", "medium", "large"], spacing: -1, icons: { main: 55, small: 40 } };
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
