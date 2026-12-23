import test from "node:test";
import assert from "node:assert/strict";

import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { loadRegistry } from "./registry.mjs";
import { loadCanonical } from "./tokens.mjs";
import {
  BOX_BESIDE_TEXT, DENSITIES, DENSITY_FILE, HALO_FIELDS, KINDS, LADDERS, ROUNDING_RULES, SUMS,
  aliasTable, checkTable, contractLimits, defaultAnchor, ladder, loadDensity, readBase, readContracts,
  resolveAnchor, stepName, validateDensity,
} from "./version.mjs";
import { renderVersionReport } from "../version-report.mjs";

// Most tests run against the real tokens and contracts, because what matters is
// that the two agree.

const root = fileURLToPath(new URL("../../", import.meta.url));
const collections = loadCanonical(root);
const base = readBase(collections);
const density = loadDensity(root);
const contracts = readContracts(loadRegistry(root), base);
const anchorRole = "size/s-5_000";
const anchors = density.anchor.candidates;

const at = (anchor, rule = "nearest", record = density) => resolveAnchor(base, record, contracts, { anchor, rule });
const runs = (table) => [...LADDERS.keys()].map((name) => ladder(table, name).values.join("/"));

// -- the table ----------------------------------------------------------------

test("the default anchor in regular density gives today's reference for every role, under every rule", () => {
  const dimension = collections.find(({ name }) => name === "dimension");
  assert.equal(defaultAnchor(density, base), 40);
  for (const rule of ROUNDING_RULES.keys()) {
    const { table } = at(40, rule).get("regular");
    assert.equal(table.size, dimension.tokens.size);
    for (const [role, token] of dimension.tokens) {
      assert.equal(table.get(role).step, token.ref.get("default"), `${rule}: ${role}`);
    }
  }
});

test("the nearest rule rounds the formula to today's scale", () => {
  assert.deepEqual(runs(at(40).get("compact").table),
    ["20/26/32/38/44", "12/16/20/22/26", "10/12/12/14/16", "3/4/5/6/6"]);
  assert.deepEqual(runs(at(38).get("regular").table).slice(0, 2), ["22/30/38/44/56", "16/20/22/26/30"]);
  assert.deepEqual(runs(at(40).get("spacious").table).slice(0, 2), ["28/38/48/56/64", "20/24/28/34/38"]);
});

test("of two equally near steps the larger one is taken", () => {
  // 20 × 38 / 40 is 19, halfway between 18 and 20.
  const entry = at(38).get("regular").table.get("size/s-2_500");
  assert.deepEqual(entry, { target: 19, value: 20, step: "dimension-scale/s-2_500" });
});

test("a step name is its ratio to 8, as every step of the scale is named today", () => {
  for (const { name, value } of base.scale) assert.equal(stepName(value), name);
});

test("the dense scale adds the anchors that today's scale does not have", () => {
  for (const anchor of [42, 46]) {
    assert.equal(at(anchor).get("regular").counts.get("anchor"), 1);
    assert.equal(at(anchor, "nearest-dense").get("regular").table.get(anchorRole).value, anchor);
  }
});

test("a manual step wins over the rule, at its own anchor and under the recorded rule only", () => {
  const manual = new Map([["40", new Map([["dimension/size/s-2_250", "dimension-scale/s-2_000"]])]]);
  const record = { ...density, densities: new Map([...density.densities, ["compact", { ratio: 0.8, manual }]]) };
  const step = (anchor, rule) => at(anchor, rule, record).get("compact").table.get("size/s-2_250").value;
  assert.deepEqual(validateDensity(record, collections), []);
  assert.equal(step(40, "nearest"), 16);
  assert.equal(step(40, "nearest-dense"), 14);
  assert.equal(step(44, "nearest"), 16, "anchor 44 has no manual step, and the formula gives 15.84");
  assert.equal(at(40).get("compact").table.get("size/s-2_250").value, 14);
});

// -- fitting --------------------------------------------------------------------

test("fitted sizes keep every contract, their order and the anchor", () => {
  for (const rule of ["fitted", "fitted-dense"]) {
    for (const anchor of anchors) {
      for (const [name, { table, counts, ratio }] of at(anchor, rule)) {
        const where = `${rule}, anchor ${anchor}, ${name}`;
        for (const kind of ["order", "fields", "line", "merged", "odd"]) assert.equal(counts.get(kind), 0, `${where}: ${kind}`);
        const sizes = base.roles.filter(({ group }) => group === "size").map(({ role }) => table.get(role).value);
        assert.deepEqual(sizes, [...sizes].sort((a, b) => a - b), where);
        const { value, target } = table.get(anchorRole);
        assert.ok(Math.abs(value - target) <= 4, `${where}: the anchor role is ${value} for ${anchor * ratio}`);
      }
    }
  }
});

test("the search finds the same steps as trying every combination", () => {
  const values = [12, 14, 16, 18, 20, 40];
  const small = {
    measure: () => 0,
    scale: [0, 4, 6, 7, 8, 10, 12, 14, 16, 18, 20, 24, 28, 32, 40, 48].map((value) => ({ name: stepName(value), value })),
    roles: values.map((value) => ({ role: `size/${stepName(value)}`, group: "size", value })),
  };
  const role = (value) => `size/${stepName(value)}`;
  const limits = {
    floors: new Map([[role(12), 8], [role(16), 14]]),
    apart: [[12, 14], [14, 16], [16, 18], [16, 20]].map((pair) => pair.map(role)),
  };
  const steps = small.scale.map(({ value }) => value).filter((value) => value && value % 2 === 0);
  const nearest = (target) => steps.reduce((a, b) => (Math.abs(b - target) <= Math.abs(a - target) ? b : a));

  for (const ratio of [0.6, 0.7, 0.8, 0.85, 0.95, 1.1, 1.2]) {
    let best = { cost: Infinity };
    const visit = (chosen, cost) => {
      const i = chosen.length;
      if (i === values.length) {
        const of = new Map(values.map((value, j) => [role(value), chosen[j]]));
        if (limits.apart.every(([a, b]) => of.get(a) !== of.get(b)) && cost < best.cost) best = { cost };
        return;
      }
      const target = Number((values[i] * ratio).toFixed(6));
      for (const step of steps) {
        if (step < (chosen.at(-1) ?? 0) || step < (limits.floors.get(role(values[i])) ?? 0)) continue;
        if (values[i] === 40 && step !== nearest(target)) continue;
        visit([...chosen, step], cost + ((step - target) / target) ** 2);
      }
    };
    visit([], 0);
    const table = aliasTable(small, { anchorRole: role(40), anchor: 40, ratio, rule: "fitted", limits });
    const cost = [...table.values()].reduce((sum, { value, target }) => sum + ((value - target) / target) ** 2, 0);
    assert.ok(Math.abs(cost - best.cost) < 1e-9, `ratio ${ratio}: ${cost} against ${best.cost}`);
  }
});

test("a density that no set of steps can hold fails instead of guessing", () => {
  const limits = { floors: new Map([[anchorRole, 30]]), apart: [] };
  const table = aliasTable(base, { anchorRole, anchor: 40, ratio: 0.5, rule: "fitted", limits });
  assert.equal(table, null);
  const result = checkTable(base, contracts, { table, anchor: 40, anchorRole, isRegular: false });
  assert.equal(result.works, false);
  assert.equal(result.solved, false);
});

// -- the check --------------------------------------------------------------------

const today = at(40).get("regular").table;
/** Today's table with some roles moved, checked as regular density. */
const moved = (changes, options = {}) => {
  const table = new Map(today);
  for (const [role, value] of Object.entries(changes)) table.set(role, { ...table.get(role), value });
  return checkTable(base, contracts, { table, anchor: 40, anchorRole, isRegular: true, ...options });
};
const found = (result, kind) => result.findings.filter((finding) => finding.kind === kind);

test("today's table has no problem, and its small targets are the ones already known", () => {
  const { works, counts } = moved({});
  assert.equal(works, true);
  for (const kind of KINDS.keys()) if (kind !== "target") assert.equal(counts.get(kind), 0, kind);
  assert.equal(counts.get("target"), 33);
});

test("each kind of problem is found and only the blocking ones fail", () => {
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

  const anchor = moved({}, { anchor: 38 });
  assert.equal(anchor.counts.get("anchor"), 1);
  assert.equal(anchor.works, false);

  const gaps = moved({ "gap/g-0_625": 4 });
  assert.ok(gaps.counts.get("gaps") > 0);
  assert.equal(gaps.works, true);

  const odd = moved({ "size/s-1_000": 7 });
  assert.ok(odd.counts.get("odd") > 0);
  assert.equal(odd.works, true);

  const sums = moved({ "size/s-5_500": 46 });
  assert.deepEqual(found(sums, "sums").map(({ contract, size }) => [contract, size]), [["Switcher", "extra large"]]);
  assert.equal(sums.works, true);
});

test("a density with the same step as regular has no effect, and that fails it", () => {
  const same = moved({ "size/s-3_000": 22 }, { isRegular: false, regular: today });
  assert.equal(same.works, false);
  const roles = found(same, "still").map(({ text }) => text.split(" ")[0]);
  assert.ok(roles.includes("size/s-5_000"));
  assert.ok(!roles.includes("size/s-3_000"));
});

test("a target is the whole control: the text beside a box, the padding of a row, the halo of Button Inner", () => {
  const targets = found(moved({}), "target").map(({ contract, size, text }) => `${contract} ${size}: ${text}`);
  assert.ok(targets.includes("Checkbox Text extra small: box 18, today 18"), "the text line is taller than the box");
  assert.ok(!targets.some((text) => text.startsWith("Dropdown Item")), "4 + 16 + 4 is 24");
  assert.ok(targets.includes("Select medium: clear 22.4, today 22.4"));
  assert.ok(!targets.some((text) => text.startsWith("Modal")), "20 × 1.4 is 28");
  const tight = found(moved({ "gap/g-0_500": 3 }), "target").map(({ contract, size, text }) => `${contract} ${size}: ${text}`);
  assert.ok(tight.includes("Dropdown Item Default extra small: row 22, today 24"));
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

test("a contract box that holds text is at least as high as the text today, unless it is listed as standing beside it", () => {
  const { floors } = contractLimits(contracts);
  assert.ok(floors.size > 0);
  for (const [role, line] of floors) assert.ok(today.get(role).value >= line, `${role} holds a line of ${line}`);
});

test("a size row value that is not a token or a number is refused, not skipped", () => {
  const read = (row) => readContracts([{ id: "X", role: "trigger", sizingModel: { sizes: [{ size: "medium", ...row }] } }], base);
  assert.equal(read({ max_height: 264 })[0].rows[0].numbers.get("max_height"), 264);
  assert.throws(() => read({ box: "size/s-9_999" }), /X, medium: box is "size\/s-9_999", which is not a dimension role/);
  assert.throws(() => read({ font_size: "size/9_999" }), /not a font token/);
  assert.throws(() => read({ box: "medium" }), /not a token name or a number/);
});

// -- the record -----------------------------------------------------------------------

test("reading the record keeps its manual steps and reports keys it does not know", () => {
  const dir = mkdtempSync(path.join(tmpdir(), "stylos-density-"));
  const text = readFileSync(path.join(root, DENSITY_FILE), "utf8");
  const write = (from, to) => {
    assert.ok(text.includes(from));
    mkdirSync(path.join(dir, "tokens"), { recursive: true });
    writeFileSync(path.join(dir, DENSITY_FILE), text.replace(from, to));
    return loadDensity(dir);
  };
  try {
    assert.equal(loadDensity(dir), null);
    const steps = '      "40":\n        "dimension/size/s-2_250": "dimension-scale/s-2_000"\n';
    const kept = write("\n    ratio: 0.8\n", `\n    ratio: 0.8\n    manual:\n${steps}`);
    assert.deepEqual(kept.unknown, []);
    assert.equal(kept.densities.get("compact").manual.get("40").get("dimension/size/s-2_250"), "dimension-scale/s-2_000");
    const misspelled = write("\n    ratio: 0.8\n", `\n    ratio: 0.8\n    manul:\n${steps}`);
    assert.deepEqual(misspelled.unknown, ["compact.manul"]);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("the record is valid, and each kind of mistake in it is named", () => {
  assert.deepEqual(validateDensity(density, collections), []);
  assert.deepEqual(validateDensity(null, collections), []);
  assert.deepEqual([...density.densities.keys()], DENSITIES);

  const anchor = (candidates, role = density.anchor.role) => ({ anchor: { role, candidates } });
  const densities = (changes) => ({ densities: new Map([...density.densities].map(([name, data]) => [name, { ...data, ...changes[name] }])) });
  const manual = (name, anchorKey, from, to) => densities({ [name]: { manual: new Map([[anchorKey, new Map([[from, to]])]]) } });
  const [size, step] = ["dimension/size/s-2_000", "dimension-scale/s-1_750"];
  for (const [change, message] of [
    [anchor([38, 39, 40]), /39 must be a positive even whole number/],
    [anchor([40, 38]), /rising order/],
    [anchor([]), /at least one value/],
    [anchor([36, 38]), /must include 40/],
    [anchor(anchors, "dimension/gap/g-1_000"), /existing dimension\/size role/],
    [{ densities: new Map([...density.densities].reverse()) }, /in that order/],
    [densities({ compact: { ratio: 1.1 } }), /must rise/],
    [densities({ compact: { ratio: 0 } }), /ratio above zero/],
    [densities({ regular: { ratio: 1.05 } }), /ratio of regular must be 1/],
    [{ rounding: "down" }, /rounding must be one of/],
    [{ rounding: "fitted-dense" }, /steps that dimension-scale does not have: 42, 46/],
    [{ source: {} }, /date of its decision/],
    [{ unknown: ["compact.manul"] }, /unknown key "compact\.manul"/],
    [manual("compact", "41", size, step), /not an anchor candidate/],
    [manual("compact", "40", "dimension/size/s-9_999", step), /not a dimension role/],
    [manual("compact", "40", size, "dimension-scale/s-9_999"), /not a step of dimension-scale/],
    [manual("regular", "40", size, step), /would change today's values/],
  ]) {
    const errors = validateDensity({ ...density, ...change }, collections);
    assert.ok(errors.some((error) => message.test(error)), `${message}: ${errors.join(" | ")}`);
  }
});

// -- the report -------------------------------------------------------------------------

test("the report shows every anchor in every density under every rule", () => {
  const report = renderVersionReport({ base, density, contracts });
  const rows = report.split("\n").filter((line) => /^\| \d+ \| (compact|regular|spacious) \| \d+\/\d+/.test(line));
  assert.equal(rows.length, anchors.length * DENSITIES.length * ROUNDING_RULES.size);
  for (const { label } of ROUNDING_RULES.values()) assert.ok(report.includes(`### ${label}`));
  assert.ok(report.includes("Badge medium: height 12, line 14"));
  assert.ok(report.includes("Dropdown `max_height`"));
  assert.doesNotMatch(report, /undefined|NaN|\[object/);
});

test("the report survives a density that no set of steps can hold", () => {
  const record = { ...density, densities: new Map([...density.densities, ["compact", { ratio: 0.45, manual: new Map() }]]) };
  const report = renderVersionReport({ base, density: record, contracts, details: ["fitted"] });
  assert.ok(report.includes("no set of steps holds"));
  assert.doesNotMatch(report, /undefined|NaN|\[object/);
});
