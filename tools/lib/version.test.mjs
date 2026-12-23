import test from "node:test";
import assert from "node:assert/strict";

import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { loadRegistry } from "./registry.mjs";
import { loadCanonical } from "./tokens.mjs";
import {
  BOX_BESIDE_TEXT, DENSITIES, DENSITY_FILE, HALO_FIELDS, KINDS, LADDERS, READING, SIZES, SUMS,
  allSettings, checkTable, ladder, lineHeight, loadDensity, readBase, readContracts, readReference,
  resolveSetting, steps, todayTable, validateDensity,
} from "./version.mjs";
import { renderVersionReport } from "../version-report.mjs";

// Most tests run against the real tokens and contracts, because what matters is
// that the two agree.

const root = fileURLToPath(new URL("../../", import.meta.url));
const collections = loadCanonical(root);
const base = readBase(collections);
const density = loadDensity(root);
const contracts = readContracts(loadRegistry(root), base);
const settings = allSettings(density);
const minObject = density.system.min_object;

const at = (anchor, difference, system) => resolveSetting(base, density, contracts, { anchor, difference, system });
const blocked = (result) => result.findings.filter(({ kind }) => KINDS.get(kind).blocks)
  .map(({ kind, contract, size, text }) => `${kind}: ${contract} ${size}: ${text}`);

// -- the guard ------------------------------------------------------------------

test("every setting a product may choose works in every density", () => {
  assert.equal(settings.length, density.anchor.candidates.length * density.difference.candidates.length);
  for (const setting of settings) {
    for (const [name, result] of at(setting.anchor, setting.difference)) {
      assert.deepEqual(blocked(result), [], `anchor ${setting.anchor}, difference ${setting.difference}, ${name}`);
      assert.equal(result.works, true);
    }
  }
});

test("a value outside the record breaks a setting, so the check can fail", () => {
  const densities = (name, ratio) => ({ densities: new Map([...density.system.densities, [name, ratio]]) });
  for (const [kind, name, results] of [
    ["close", "compact", at(30, 0.16)],
    ["close", "compact", at(32, 0.13)],
    ["held", "compact", at(32, 0.22)],
    ["held", "compact", at(32, 0.2, densities("compact", 0.75))],
    ["still", "spacious", at(32, 0.16, densities("spacious", 1.05))],
    ["mark", "regular", at(40, 0.2, { element: 0.45 })],
    ["part", "compact", at(32, 0.2, { min_object: 16 })],
  ]) {
    const result = results.get(name);
    assert.equal(result.works, false);
    assert.ok(result.counts.get(kind) > 0, `${kind}: ${blocked(result).join(" | ")}`);
  }
});

// -- the tables -----------------------------------------------------------------

test("the object ladders follow the anchor, the difference and the ratio", () => {
  const objects = (...setting) => Object.fromEntries([...at(...setting)].map(([name, { objects: own }]) => [name, own.join("/")]));
  assert.deepEqual(objects(32, 0.16), { compact: "20/22/26/30/34", regular: "22/26/32/38/42", spacious: "28/34/40/46/52" });
  assert.deepEqual(objects(40, 0.2), { compact: "20/26/32/38/44", regular: "24/32/40/48/56", spacious: "30/40/50/60/72" });
});

test("at today's anchor and difference the heights are today's", () => {
  const today = todayTable(base, contracts);
  assert.deepEqual(at(40, 0.2).get("regular").objects, today.objects);
});

test("a size takes an even step, never falls and holds its text", () => {
  for (const { anchor, difference } of settings) {
    for (const [name, table] of at(anchor, difference)) {
      const where = `anchor ${anchor}, difference ${difference}, ${name}`;
      assert.ok(table.objects[0] >= minObject, where);
      table.sizes.forEach(({ roles, texts }, i) => {
        for (const [role, { value }] of roles) {
          if (role.startsWith("size/")) assert.equal(value % 2, 0, `${where}: ${role} is ${value}`);
        }
        assert.ok(Math.min(...texts.values()) >= Math.min(density.system.min_text, base.fonts[0].value), where);
        assert.ok(lineHeight(base, "text", table.sizes[i].text) <= table.objects[i], where);
      });
    }
  }
});

test("the same role can have two values, one for each size it is used in", () => {
  const { sizes } = at(40, 0.2).get("regular");
  const role = "size/s-3_000";
  assert.equal(sizes[SIZES.indexOf("extra small")].roles.get(role).value, 24, "the object of extra small");
  assert.equal(sizes[SIZES.indexOf("medium")].roles.get(role).value, 26, "the icon of medium");
});

test("steps are every even value up to the limit, and then those of the scale", () => {
  const all = steps(base, density.system);
  for (let value = 10; value <= density.system.even_steps_to; value += 2) assert.ok(all.includes(value), `${value}`);
  const scale = base.scale.map(({ value }) => value);
  for (const value of all.filter((step) => step > density.system.even_steps_to)) assert.ok(scale.includes(value), `${value}`);
  assert.deepEqual(all, [...all].sort((a, b) => a - b));
});

// -- the check --------------------------------------------------------------------

/** Today's table with some roles moved in every size, checked as regular density. */
const moved = (changes, options = {}) => {
  const table = todayTable(base, contracts);
  for (const { roles } of table.sizes) {
    for (const [role, value] of Object.entries(changes)) roles.set(role, { ...roles.get(role), value });
  }
  return checkTable(base, contracts, { table: { ...table, ...options.table }, minObject, ...options.check });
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
  assert.deepEqual(kinds({ check: { regular: today } }), ["still"]);
  assert.deepEqual(kinds({ check: { minObject: 36 } }), ["held"]);
  assert.deepEqual(kinds({ table: { objects: [24, 32, 40, 42, 56] } }), ["close"]);
  assert.deepEqual(kinds({ table: { icons: [16, 20, 36, 38, 42] } }), ["mark"]);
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
  const withSizes = loadRegistry(root).filter(({ sizingModel }) => sizingModel?.sizes?.length);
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
    assert.deepEqual(ladder(table, name), roles.map((role) => base.roles.find((entry) => entry.role === role).value));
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
    assert.deepEqual(write("  difference:", "  diference:"), ["settings.diference"]);
    assert.deepEqual(write("    role:", "    rol:"), ["settings.anchor.rol"]);
    assert.deepEqual(write("  element:", "  icon:"), ["system.icon"]);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("the record is valid, and each kind of mistake in it is named", () => {
  assert.deepEqual(validateDensity(density, collections), []);
  assert.deepEqual(validateDensity(null, collections), []);
  assert.deepEqual([...density.system.densities.keys()], DENSITIES);

  const anchor = (candidates, role = density.anchor.role) => ({ anchor: { role, candidates } });
  const difference = (candidates) => ({ difference: { candidates } });
  const system = (changes) => ({ system: { ...density.system, ...changes } });
  const ratios = (changes) => system({ densities: new Map([...density.system.densities, ...Object.entries(changes)]) });
  for (const [change, message] of [
    [anchor([38, 39, 40]), /39 must be a positive even whole number/],
    [anchor([40, 38]), /rising order/],
    [anchor([]), /anchor\.candidates needs at least one value/],
    [anchor([36, 38]), /must include 40/],
    [anchor([40], "dimension/gap/g-1_000"), /existing dimension\/size role/],
    [difference([]), /difference\.candidates needs at least one value/],
    [difference([0.2, 0.16]), /differences must be in rising order/],
    [difference([16, 20]), /difference 16 must be between 0 and 0\.5/],
    [system({ densities: new Map([...density.system.densities].reverse()) }), /in that order/],
    [ratios({ compact: 1.1 }), /must rise/],
    [ratios({ compact: 0 }), /ratio above zero/],
    [ratios({ regular: 1.05 }), /ratio of regular must be 1/],
    [system({ element: 64 }), /system\.element must be a part of the object/],
    [system({ text: undefined }), /system\.text must be a part of the object/],
    [system({ min_object: 21 }), /system\.min_object must be a positive even whole number/],
    [system({ even_steps_to: undefined }), /system\.even_steps_to must be a positive even whole number/],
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
  const rows = report.split("\n").filter((line) => /^\| \d+ \| \d+ % \| (compact|regular|spacious) \| \d+\/\d+/.test(line));
  assert.equal(rows.length, settings.length * DENSITIES.length);
  assert.ok(report.includes(`${settings.length} of ${settings.length} settings work in every density.`));
  const { densities, element, text } = density.system;
  for (const part of [...density.difference.candidates, densities.get("compact"), densities.get("spacious"), element, text]) {
    assert.ok(report.includes(`**${Number((part * 100).toFixed(1))} %**`), `${part} is not among the values the report tries`);
  }
  assert.ok(report.includes(`**${minObject} px**`));
  assert.ok(report.includes("Dropdown `max_height`"));
  assert.doesNotMatch(report, /undefined|NaN|\[object/);
});

test("the report says why a setting fails", () => {
  const record = { ...density, anchor: { ...density.anchor, candidates: [30, 40] } };
  const report = renderVersionReport({ base, density: record, contracts });
  assert.ok(report.includes("2 of 4 settings work"));
  assert.match(report, /Anchor 30, 16 %, compact: \*\*sizes too close\*\* — Button/);
});

test("the reading limits are the ones the problems are described with", () => {
  assert.ok(KINDS.get("part").meaning.includes(`${READING.text[0]}`) && KINDS.get("part").meaning.includes(`${READING.text[1]}`));
  assert.ok(KINDS.get("close").meaning.includes(`${READING.apart} px`));
});
