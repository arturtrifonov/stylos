import test from "node:test";
import assert from "node:assert/strict";

import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { loadRegistry } from "./registry.mjs";
import { loadCanonical } from "./tokens.mjs";
import {
  BOX_BESIDE_TEXT, CENTRE, DENSITIES, DENSITY_FILE, HALO_FIELDS, KINDS, LADDERS, READING, SIZES, SUMS,
  allSettings, buildLadder, checkTable, componentRows, levelRow, lineHeight, loadDensity, readBase, readContracts,
  readReference, resolveSetting, sizeRows, spaceAround, spacesOf, steps, stepsOf, todayTable, validateDensity,
} from "./version.mjs";
import { renderVersionReport } from "../version-report.mjs";

// Most tests run against the real tokens and contracts, because what matters is
// that the two agree.

const root = fileURLToPath(new URL("../../", import.meta.url));
const collections = loadCanonical(root);
const base = readBase(collections);
const entries = loadRegistry(root);
const density = loadDensity(root, entries);
const contracts = readContracts(entries, base);
const settings = allSettings(density);
const { system: held } = density;
const minObject = held.min_object;

const ladderAt = (anchor, sizeStep) => buildLadder(base, { anchor, sizeStep, system: held });
const at = (anchor, sizeStep, system) => resolveSetting(base, density, contracts, { anchor, sizeStep, system });
/** Every setting in every density: what the rows and the components are calculated from. */
const everywhere = settings.flatMap(({ anchor, sizeStep }) => {
  const ladder = ladderAt(anchor, sizeStep);
  return [...held.densities].map(([name, shift]) =>
    ({ ladder, anchor, shift, where: `anchor ${anchor}, sizeStep ${sizeStep}, ${name}` }));
});
const blocked = (result) => result.findings.filter(({ kind }) => KINDS.get(kind).blocks)
  .map(({ kind, contract, size, text }) => `${kind}: ${contract} ${size}: ${text}`);

// -- the guard ------------------------------------------------------------------

test("every setting a product may choose works in every density", () => {
  assert.equal(settings.length, density.anchor.candidates.length * density.sizeSteps.length);
  for (const setting of settings) {
    for (const [name, result] of at(setting.anchor, setting.sizeStep)) {
      assert.deepEqual(blocked(result), [], `anchor ${setting.anchor}, sizeStep ${setting.sizeStep}, ${name}`);
      assert.equal(result.works, true);
    }
  }
});

test("unsupported choices fail and malformed rows still trigger the report", () => {
  assert.throws(() => ladderAt(28, "small"), /Unsupported Object size/);
  assert.throws(() => ladderAt(40, 0.2), /Unsupported Object size/);
  const changed = row => at(40, "large", { objects: { large: { 40: row } } });
  for (const [kind, name, results] of [
    ["close", "compact", changed([20, 24, 26, 40, 48, 56, 64])],
    ["anchor", "regular", changed([20, 24, 32, 38, 48, 56, 64])],
    ["mark", "regular", at(40, "large", { element: 0.45 })],
    ["part", "compact", at(32, "large", { text: 0.7 })],
  ]) {
    const result = results.get(name);
    assert.equal(result.works, false);
    assert.ok(result.counts.get(kind) > 0, `${kind}: ${blocked(result).join(" | ")}`);
  }
});

// -- the tables -----------------------------------------------------------------

test("the ladder has one step more on each side than a density has sizes", () => {
  const objects = (...setting) => ladderAt(...setting).map(({ object }) => object).join("/");
  assert.equal(objects(32, "small"), "20/24/28/32/36/40/44");
  assert.equal(objects(32, "large"), "20/22/26/32/38/44/50");
  assert.equal(objects(40, "large"), "20/24/32/40/48/56/64");
});

test("increasing the base never shrinks a position, and Large spreads both sides of M", () => {
  let previous;
  for (const anchor of density.anchor.candidates) {
    const rows = density.sizeSteps.map(step => ladderAt(anchor, step).map(cell => cell.object));
    for (const [n, row] of rows.entries()) {
      assert.equal(row[3], anchor);
      if (previous) row.forEach((value, i) => assert.ok([0, 2, 4].includes(value - previous[n][i])));
    }
    const [small, large] = rows;
    assert.deepEqual(large.slice(1, 6).map((value, i) => value - small[i + 1]), [anchor <= 36 ? -2 : -4, -2, 0, 2, 4]);
    assert.ok(large[0] < small[0] || (large[0] === minObject && small[0] === minObject));
    assert.ok(large[6] > small[6]);
    previous = rows;
  }
});

test("a density moves every size by one step, so medium in compact is small in regular", () => {
  for (const { anchor, sizeStep } of settings) {
    const ladder = ladderAt(anchor, sizeStep);
    const results = at(anchor, sizeStep);
    for (const [name, shift] of held.densities) {
      const { objects, icons, sizes } = results.get(name);
      const own = stepsOf(ladder, held, shift);
      const where = `anchor ${anchor}, sizeStep ${sizeStep}, ${name}`;
      assert.deepEqual(objects, own.map(({ object }) => object), where);
      assert.deepEqual(icons, own.map(({ icon }) => icon), where);
      assert.deepEqual(sizes.map(({ text }) => text), own.map(({ text }) => text), where);
    }
    const [compact, regular, spacious] = DENSITIES.map((name) => results.get(name).objects);
    assert.deepEqual(compact.slice(1), regular.slice(0, -1));
    assert.deepEqual(regular.slice(1), spacious.slice(0, -1));
  }
});

test("a size takes an even step, never falls and holds its text", () => {
  for (const { anchor, sizeStep } of settings) {
    for (const [name, table] of at(anchor, sizeStep)) {
      const where = `anchor ${anchor}, sizeStep ${sizeStep}, ${name}`;
      assert.ok(table.objects[0] >= minObject, where);
      table.sizes.forEach(({ roles, texts }, i) => {
        for (const [role, { value }] of roles) {
          if (role.startsWith("size/")) assert.equal(value % 2, 0, `${where}: ${role} is ${value}`);
        }
        assert.ok(Math.min(...texts.values()) >= Math.min(held.min_text, base.fonts[0].value), where);
        assert.ok(lineHeight(base, "text", table.sizes[i].text) <= table.objects[i], where);
      });
    }
  }
});

test("the rows keep their order in every size, and agree with the ladder", () => {
  const rising = (values) => values.every((value, i) => !i || value >= values[i - 1]);
  for (const { where, ...setting } of everywhere) {
    const rows = sizeRows(base, held, setting);
    const own = stepsOf(setting.ladder, held, setting.shift);
    assert.deepEqual(rows.get("object/height"), own.map(({ object }) => object), where);
    assert.deepEqual(rows.get("object/icon"), own.map(({ icon }) => icon), where);
    assert.deepEqual(rows.get("object/text/1100"), own.map(({ text }) => text), where);
    for (const [name, values] of rows) {
      assert.equal(values.length, SIZES.length, `${where}: ${name}`);
      assert.ok(values.every((value) => value > 0) && rising(values), `${where}: ${name} is ${values.join(" ")}`);
    }
    SIZES.forEach((size, i) => {
      for (const group of ["object/padding", "object/text"]) {
        const inGroup = [...rows].filter(([name]) => name.startsWith(`${group}/`)).map(([, values]) => values[i]);
        assert.ok(inGroup.length > 2 && rising(inGroup), `${where}, ${size}: ${group} is ${inGroup.join(" ")}`);
      }
      const [object, element, primitive] = ["object", "element", "primitive"].map((name) => rows.get(`${name}/height`)[i]);
      assert.ok(object > element && element > primitive && primitive >= held.min_text, `${where}, ${size}`);
      for (const [text, box] of [["object/text/800", object], ["object/text/1100", object], ["element/text", element]]) {
        assert.ok(lineHeight(base, "string", rows.get(text)[i]) <= box, `${where}, ${size}: ${text}`);
      }
    });
  }
});

test("a nested part of the same size sits in the middle, on whole pixels", () => {
  for (const { where, ...setting } of everywhere) {
    const rows = sizeRows(base, held, setting);
    for (const [outer, inner] of [["object", "element"], ["object", "primitive"], ["element", "primitive"]]) {
      rows.get(`${outer}/height`).forEach((height, i) => {
        const space = spaceAround(height, rows.get(`${inner}/height`)[i]);
        assert.ok(Number.isInteger(space) && space > 0, `${where}, ${SIZES[i]}: ${inner} in ${outer} leaves ${space}`);
      });
    }
  }
});

test("a step grows with the anchor to the nearest allowed value, and a density moves it to its neighbour", () => {
  const at = (anchor, shift) => {
    const spaces = spacesOf(held, { anchor, shift });
    return [500, 800, CENTRE, 1200, 1600, 2400].map((name) => spaces.get(name)).join("/");
  };
  assert.equal(at(40, 0), "6/10/12/16/20/28");
  assert.equal(at(40, -1), "5/8/10/12/16/24");
  assert.equal(at(40, 1), "7/12/16/20/24/32");
  assert.equal(at(34, 0), "5/8/10/14/18/24");
  assert.equal(at(46, 0), "7/12/14/18/24/32");
  assert.deepEqual(spacesOf(held, { anchor: held.spacesAt }), held.spaces, "the values that are written down");
  assert.equal(spacesOf(held, { anchor: 32, shift: -1 }).get(50), held.line[0], "the lowest step has none below it");
  assert.equal(spacesOf(held, { anchor: 48, shift: 1 }).get(2800), 44, "the highest step takes the next allowed value");
});

test("every step is larger than the one before it, except where the allowed values end", () => {
  for (const { anchor, shift, where } of everywhere) {
    const values = [...spacesOf(held, { anchor, shift }).values()];
    values.forEach((value, i) => {
      assert.ok(held.line.includes(value), `${where}: ${value} is not allowed`);
      if (i) assert.ok(value > values[i - 1] || value === held.line[0], `${where}: ${value} after ${values[i - 1]}`);
    });
  }
});

test("a step stays larger than the one before it when both are nearest to the same value", () => {
  const system = { line: [4, 8, 10, 12, 14], spacesAt: 40, spaces: new Map([[800, 10], [CENTRE, 12]]) };
  // At 36 the exact values are 9 and 10.8, and 10 is the nearest allowed one to both.
  assert.deepEqual([...spacesOf(system, { anchor: 36 }).values()], [8, 10]);
});

test("the paddings of a button and a field differ in every size, and a button keeps to half its height", () => {
  for (const { where, ...setting } of everywhere) {
    const rows = sizeRows(base, held, setting);
    for (const name of ["object/padding/1000", "object/padding/1600"]) {
      const values = rows.get(name);
      assert.ok(values.every((value, i) => !i || value > values[i - 1]), `${where}: ${name} is ${values.join("/")}`);
    }
    if (setting.shift) continue;
    const medium = SIZES.indexOf("medium");
    const off = Math.abs(rows.get("object/padding/1600")[medium] - rows.get("object/height")[medium] / 2);
    assert.ok(off <= 1, `${where}: the padding of a medium button is ${off} px from half its height`);
  }
});

test("a row of spaces goes step by step from medium, unless it lists all five", () => {
  const rows = sizeRows(base, held, { ladder: ladderAt(40, "large"), anchor: 40, shift: 0 });
  const named = (...names) => names.map((name) => held.spaces.get(name));
  assert.deepEqual(rows.get("object/padding/1000"), named(700, 800, 1000, 1200, 1600));
  assert.deepEqual(rows.get("gap/text lines"), named(100, 200, 200, 300, 300));
});

test("Button and Input Text keep the heights, paddings and gaps that their contracts have today", () => {
  const rows = componentRows(base, held, { ladder: ladderAt(40, "large"), anchor: 40, shift: 0 });
  const today = (id, field) => contracts.find((contract) => contract.id === id).rows
    .map(({ roles }) => base.roles.find(({ role }) => role === roles.get(field)).value);
  for (const [property, id, field] of [
    ["button/height", "Button", "box"], ["button/padding", "Button", "padding_inline"], ["button/gap", "Button", "gap"],
    ["input/height", "Input Text", "field_height"], ["input/padding", "Input Text", "padding_inline"],
    ["input/gap", "Input Text", "gap"], ["input/label gap", "Input Text", "stack_gap"],
  ]) assert.deepEqual(rows.get(property).values, today(id, field), property);
});

test("what does not depend on the size is the same in all sizes, and follows the density", () => {
  const values = (name, shift) => componentRows(base, held, { ladder: ladderAt(40, "large"), anchor: 40, shift }).get(name).values;
  assert.deepEqual(values("table/padding", 0), SIZES.map(() => 10));
  assert.deepEqual(values("table/padding", 1), SIZES.map(() => 12));
  assert.deepEqual(values("button/radius", 0), SIZES.map(() => base.measure("radius", "medium")));
});

test("the same role can have two values, one for each size it is used in", () => {
  const { sizes } = at(40, "large").get("regular");
  const role = "size/s-3_000";
  assert.equal(sizes[SIZES.indexOf("extra small")].roles.get(role).value, 24, "the object of extra small");
  assert.equal(sizes[SIZES.indexOf("medium")].roles.get(role).value, 22, "the icon of medium");
});

test("steps are every even value up to the limit, and then those of the scale", () => {
  const all = steps(base, held);
  for (let value = 10; value <= held.even_steps_to; value += 2) assert.ok(all.includes(value), `${value}`);
  const scale = base.scale.map(({ value }) => value);
  for (const value of all.filter((step) => step > held.even_steps_to)) assert.ok(scale.includes(value), `${value}`);
  assert.deepEqual(all, [...all].sort((a, b) => a - b));
});

// -- the check --------------------------------------------------------------------

/** Today's table with some roles moved in every size, checked as regular density. */
const moved = (changes, options = {}) => {
  const table = todayTable(base, contracts);
  for (const { roles } of table.sizes) {
    for (const [role, value] of Object.entries(changes)) roles.set(role, { ...roles.get(role), value });
  }
  return checkTable(base, contracts, { table: { ...table, ...options.table }, ...options.check });
};
const found = (result, kind) => result.findings.filter((finding) => finding.kind === kind);

test("today's table has no problem, and its small targets are the ones already known", () => {
  const { works, counts } = moved({}, { check: { anchor: 40 } });
  assert.equal(works, true);
  for (const kind of KINDS.keys()) if (kind !== "target") assert.equal(counts.get(kind), 0, kind);
  assert.equal(counts.get("target"), 33);
});

test("a problem in a contract is found, and only the blocking ones fail", () => {
  const falls = moved({ "size/s-4_000": 22 });
  assert.ok(found(falls, "order").some(({ contract, text }) => contract === "Button" && text === "box falls from 24 to 22"));
  assert.equal(falls.works, false);

  const swap = moved({ "size/s-2_000": 26 });
  assert.ok(found(swap, "fields").some(({ contract, size }) => contract === "Button" && size === "extra small"));

  const line = moved({ "size/s-2_000": 12 });
  assert.deepEqual(found(line, "line").map(({ contract, size, text }) => [contract, size, text]),
    [["Badge", "medium", "height 12, line 14"]]);

  const merged = moved({ "size/s-3_000": 32 });
  assert.ok(found(merged, "merged").some(({ contract, size }) => contract === "Button" && size === "extra small – small"));
  assert.equal(merged.works, false);

  const gaps = moved({ "gap/g-0_625": 4 });
  assert.ok(gaps.counts.get("gaps") > 0);
  assert.equal(gaps.works, true);

  const sums = moved({ "size/s-5_500": 46 });
  assert.deepEqual(found(sums, "sums").map(({ contract, size }) => [contract, size]), [["Switcher", "extra large"]]);
  assert.equal(sums.works, true);
});

test("a problem in the reference object is found and fails", () => {
  const kinds = (options) => {
    const result = moved({}, options);
    assert.equal(result.works, false);
    return [...result.counts].filter(([kind, count]) => count && KINDS.get(kind).blocks).map(([kind]) => kind);
  };
  const today = todayTable(base, contracts);
  assert.deepEqual(kinds({ check: { anchor: 38 } }), ["anchor"]);
  assert.deepEqual(kinds({ table: { objects: [24, 32, 40, 42, 56] } }), ["close"]);
  assert.deepEqual(kinds({ table: { icons: [16, 20, 36, 38, 42] } }), ["mark"]);
  const lowest = today.sizes.map((size, i) => ({ ...size, step: i + 1 }));
  const pinched = { objects: [28, 30, 40, 48, 56], sizes: lowest.map((size, i) => (i < 2 ? { ...size, text: 14 } : size)) };
  assert.equal(moved({}, { table: pinched }).works, true, "the two lowest steps may come close");
  const sizes = today.sizes.map((size, i) => (i === 2 ? { ...size, text: 14 } : size));
  assert.deepEqual(kinds({ table: { sizes } }), ["part"]);
});

test("a target is the whole control: the text beside a box, the padding of a row, the halo of Button Inner", () => {
  const targets = found(moved({}), "target").map(({ contract, size, text }) => `${contract} ${size}: ${text}`);
  assert.ok(targets.includes("Checkbox Text extra small: box 18"), "the text line is taller than the box");
  assert.ok(!targets.some((text) => text.startsWith("Dropdown Item")), "4 + 16 + 4 is 24");
  assert.ok(targets.includes("Select medium: clear 22.4"));
  assert.ok(!targets.some((text) => text.startsWith("Modal")), "20 × 1.4 is 28");
  const tight = found(moved({ "gap/g-0_500": 3 }), "target").map(({ contract, size, text }) => `${contract} ${size}: ${text}`);
  assert.ok(tight.includes("Dropdown Item Default extra small: row 22"));
});

// -- what the module says about contracts -------------------------------------------

test("every contract with sizes is read, and the named exceptions exist in them", () => {
  const byId = new Map(contracts.map((contract) => [contract.id, contract]));
  const withSizes = entries.filter(({ sizingModel }) => sizingModel?.sizes?.length);
  assert.equal(contracts.length, withSizes.length);
  for (const id of BOX_BESIDE_TEXT) assert.ok(byId.get(id)?.rows.every(({ roles, lines }) => roles.has("box") && lines.has("line_height")), id);
  for (const [id, field] of HALO_FIELDS) assert.ok(byId.get(id)?.rows.every(({ roles }) => roles.has(field)), id);
  for (const { whole, parts } of SUMS) {
    for (const [id, field] of [whole, ...parts]) assert.ok(byId.get(id)?.rows.every(({ roles }) => roles.has(field)), `${id} ${field}`);
  }
});

test("the reference object uses the anchor role and the recommended ladders", () => {
  const reference = readReference(base, contracts);
  assert.equal(`dimension/${reference[SIZES.indexOf("medium")].object}`, density.anchor.role);
  assert.deepEqual(reference.map(({ object }) => object), LADDERS.get("Object"));
  assert.deepEqual(reference.map(({ element }) => element), LADDERS.get("Element"));
  const table = todayTable(base, contracts);
  for (const [name, roles] of LADDERS) {
    assert.deepEqual(levelRow(table, name), roles.map((role) => base.roles.find((entry) => entry.role === role).value));
  }
});

test("a size row value that is not a token or a number is refused, not skipped", () => {
  const read = (row, names = SIZES) => readContracts([{ id: "X", role: "trigger", sizingModel: { sizes: names.map((size) => ({ size, ...row })) } }], base);
  assert.equal(read({ max_height: 264 })[0].rows[0].numbers.get("max_height"), 264);
  assert.throws(() => read({ box: "size/s-9_999" }), /X, extra small: box is "size\/s-9_999", which is not a dimension role/);
  assert.throws(() => read({ font_size: "size/9_999" }), /not a font token/);
  assert.throws(() => read({ box: "medium" }), /not a token name or a number/);
  assert.throws(() => read({}, ["medium"]), /X must have the sizes extra small, small, medium, large, extra large/);
});

// -- the record -----------------------------------------------------------------------

test("reading the record reports the keys it does not know, at every level", () => {
  const dir = mkdtempSync(path.join(tmpdir(), "stylos-density-"));
  const text = readFileSync(path.join(root, DENSITY_FILE), "utf8");
  const write = (from, to) => {
    assert.ok(text.includes(from), from);
    mkdirSync(path.join(dir, "tokens"), { recursive: true });
    writeFileSync(path.join(dir, DENSITY_FILE), text.replace(from, to));
    return loadDensity(dir).unknown;
  };
  try {
    assert.equal(loadDensity(dir), null);
    assert.deepEqual(write("settings:", "settings:"), []);
    assert.deepEqual(write("\nsystem:", "\nsytem:"), ["sytem"]);
    assert.deepEqual(write("    objects:", "    objecs:"), ["system.scale.objecs"]);
    assert.deepEqual(write("    role:", "    rol:"), ["settings.anchor.rol"]);
    assert.deepEqual(write("  component:", "  components:"), ["system.components"]);
    assert.deepEqual(write("    min_object:", "    lowest:"), ["system.scale.lowest"]);
    assert.deepEqual(write("  density:\n    # How", "  density:\n    middle: 40\n    # How"), ["system.density.middle"]);
    assert.deepEqual(write("    text:", "    texts:"), ["system.size.texts"]);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("the record is valid, and each kind of mistake in it is named", () => {
  assert.deepEqual(validateDensity(density, collections), []);
  assert.deepEqual(validateDensity(null, collections), []);
  assert.deepEqual([...held.densities.keys()], DENSITIES);

  const anchor = (candidates, role = density.anchor.role) => ({ anchor: { role, candidates } });
  const small = rows => system({ objects: { ...held.objects, small: rows } });
  const system = (changes) => ({ system: { ...held, ...changes } });
  const shifts = (changes) => system({ densities: new Map([...held.densities, ...Object.entries(changes)]) });
  const row = (group, name, value) => system({ size: { ...held.size, [group]: new Map([...held.size[group], [name, value]]) } });
  const without = (group, name) => system({ size: { ...held.size, [group]: new Map([...held.size[group]].filter(([key]) => key !== name)) } });
  const points = (target) => system({ component: new Map([["button", new Map([["padding", target]])]]) });
  for (const [change, message] of [
    [anchor([38, 39, 40]), /39 must be a positive even whole number/],
    [anchor([40, 38]), /rising order/],
    [anchor([]), /anchor\.candidates needs at least one value/],
    [anchor([36, 38]), /must include 40/],
    [anchor([40], "dimension/gap/g-1_000"), /existing dimension\/size role/],
    [system({ objects: {} }), /Expected small and large/],
    [small({}), /must cover every anchor/],
    [small({ ...held.objects.small, 40: [20, 28, 34, 42, 46, 52, 60] }), /Invalid Object sizes for 40/],
    [small({ ...held.objects.small, 40: [20, 28, 35, 40, 46, 52, 60] }), /Invalid Object sizes for 40/],
    [system({ densities: new Map([...held.densities].reverse()) }), /in that order/],
    [shifts({ compact: 0.8 }), /whole number of steps/],
    [shifts({ compact: 1 }), /must rise by at least one step/],
    [shifts({ compact: 0, regular: 1, spacious: 2 }), /regular must be 0 steps/],
    [system({ min_object: 21 }), /system\.scale\.min_object must be a positive even whole number/],
    [system({ even_steps_to: undefined }), /system\.scale\.even_steps_to must be a positive even whole number/],
    [system({ line: [] }), /system\.scale\.space must rise from above 0/],
    [system({ line: [...held.line, 41] }), /has 41, which dimension-scale does not have/],
    [system({ line: held.line.slice(0, -1) }), /space\/2800 has no value at anchor 48: system\.scale\.space ends at 40/],
    [system({ spaces: new Map([[100, 1], [50, 2], [CENTRE, 12]]) }), /names in system\.density\.space must rise/],
    [system({ spaces: new Map([[50, 2], [100, 1], [CENTRE, 12]]) }), /values in system\.density\.space must rise/],
    [system({ spaces: new Map([...held.spaces, [2800, 33]]) }), /space\/2800 is 33, which system\.scale\.space does not have/],
    [system({ spaces: new Map([...held.spaces].filter(([name]) => name !== CENTRE)) }), /must have 1000, the step that the others are named after/],
    [system({ spacesAt: undefined }), /system\.density\.anchor must be the anchor/],
    [row("height", "object/height", 0.9), /object\/height must be 1/],
    [row("height", "object/icon", 64), /object\/icon must be above 0 and not above 1/],
    [without("height", "object/icon"), /object\/icon is missing, and the ladder is built from it/],
    [without("text", "object/text/1000"), /object\/text\/1000 is missing, and the other texts are named after it/],
    [row("text", "object/text/800", 0.4), /object\/text\/800 must be named by its ratio to the usual text, 900/],
    [row("space", "object/padding/800", 700), /object\/padding\/800 must take the step it is named after, not 700/],
    [row("space", "gap/components", 850), /gap\/components needs a step for each of the 5 sizes/],
    [row("space", "gap/components", 2800), /gap\/components needs a step for each of the 5 sizes/],
    [row("space", "gap/text lines", [100, 200, 200, 300]), /gap\/text lines needs a step for each of the 5 sizes/],
    [row("space", "gap/text lines", [100, 200, 200, 300, 200]), /gap\/text lines must not fall/],
    [system({ about: new Map([...held.about].filter(([name]) => name !== "gap/sections")) }), /system\.about\.gap\/sections is missing/],
    [system({ about: new Map([...held.about, ["gap/words", "Between two words"]]) }), /system\.about\.gap\/words is not a row/],
    [points("object/padding/900"), /button\.padding points to "object\/padding\/900", which is not a row/],
    [points("space/900"), /button\.padding points to "space\/900"/],
    [points("radius/huge"), /button\.padding points to "radius\/huge"/],
    [points(20), /button\.padding points to 20/],
    [{ source: {} }, /date of its decision/],
    [{ unknown: ["system.icon"] }, /unknown key "system\.icon"/],
  ]) {
    const errors = validateDensity({ ...density, ...change }, collections);
    assert.ok(errors.some((error) => message.test(error)), `${message}: ${errors.join(" | ")}`);
  }
});

// -- the report -------------------------------------------------------------------------

test("the report shows every setting in every density, and marks each recorded value", () => {
  const report = renderVersionReport({ base, density, contracts });
  const rows = report.split("\n").filter((line) => /^\| \d+ \| (small|large) \| (compact|regular|spacious) \| \d+ \|/.test(line));
  assert.equal(rows.length, settings.length * DENSITIES.length);
  assert.ok(report.includes(`${settings.length} of ${settings.length} settings work in every density.`));
  assert.ok(report.includes("| compact | extra small | small | medium | large | extra large |  |  |"));
  assert.ok(report.includes("| 32 | small | 20/24/28/32/36/40/44 |"));
  assert.ok(report.includes("| `space/1600` | 16 | 18 | 18 | 20 | 20 | 22 | 22 | 24 | 24 |"));
  assert.ok(report.includes("| `space/1000` | 10 | 12 | 16 |"));
  assert.ok(report.includes("| `object/padding/1600` | 10/12/16/20/24 | 12/16/20/24/28 | 16/20/24/28/32 |"));
  assert.ok(report.includes("| `button/padding` | `object/padding/1600` | 10/12/16/20/24 |"));
  const { element, text } = held;
  for (const part of [element, text]) {
    assert.ok(report.includes(`**${Number((part * 100).toFixed(1))} %**`), `${part} is not among the values the report tries`);
  }
  assert.ok(report.includes("| 48 | large | 20/28/38/48/58/68/78 |"));
  assert.ok(report.includes("Dropdown `max_height`"));
  assert.doesNotMatch(report, /undefined|NaN|\[object/);
});

test("the report says why a setting fails", () => {
  const record = structuredClone(density);
  record.system.objects.small[40][2] = 30;
  const report = renderVersionReport({ base, density: record, contracts });
  assert.ok(report.includes("17 of 18 settings work"));
  assert.match(report, /Anchor 40, small, compact: \*\*sizes too close\*\* — Button/);
});

test("the reading limits are the ones the problems are described with", () => {
  assert.ok(KINDS.get("part").meaning.includes(`${READING.text[0]}`) && KINDS.get("part").meaning.includes(`${READING.text[1]}`));
  assert.ok(KINDS.get("close").meaning.includes(`${READING.apart} px`));
});
