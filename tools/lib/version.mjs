// What the size and gap roles become at another anchor or density, and whether
// every contract still holds there.
//
// tokens/_density.yaml holds the authored part: the anchor, the ratios and the
// rounding rule. This module turns it into alias tables, one step of
// `dimension-scale` for every `dimension` role, and checks a table against the
// size rows of all contracts. The `font` collection does not follow density.
//
// It is an experiment. Only tools/version-report.mjs and tokens:check use it, and
// nothing here writes a file.

import { existsSync, readFileSync } from "node:fs";
import path from "node:path";

import { parse } from "./yaml.mjs";
import { resolve } from "./tokens.mjs";

export const DENSITY_FILE = "tokens/_density.yaml";
export const DENSITIES = ["compact", "regular", "spacious"];

/** The minimum target size in CSS pixels, WCAG 2.2 SC 2.5.8. */
export const MIN_TARGET = 24;

/** The compared scale has every even step up to here. */
export const DENSE_LIMIT = 64;

/**
 * The rounding rules under comparison. `dense` rounds to the scale with every
 * even step up to DENSE_LIMIT, which `dimension-scale` does not have today.
 * `fitted` looks for the nearest steps at which the contracts still hold.
 */
export const ROUNDING_RULES = new Map([
  ["nearest", { label: "Nearest step, today's scale", dense: false, fitted: false }],
  ["nearest-dense", { label: "Nearest step, dense scale", dense: true, fitted: false }],
  ["fitted", { label: "Fitted to contracts, today's scale", dense: false, fitted: true }],
  ["fitted-dense", { label: "Fitted to contracts, dense scale", dense: true, fitted: true }],
]);

/** The recommended level rows of FND-SIZING-07, and the gap run used beside them. */
export const LADDERS = new Map([
  ["Object", ["size/s-3_000", "size/s-4_000", "size/s-5_000", "size/s-6_000", "size/s-7_000"]],
  ["Element", ["size/s-2_000", "size/s-2_500", "size/s-3_000", "size/s-3_500", "size/s-4_000"]],
  ["Primitive", ["size/s-1_500", "size/s-1_750", "size/s-2_000", "size/s-2_250", "size/s-2_500"]],
  ["Gap", ["gap/g-0_500", "gap/g-0_625", "gap/g-0_750", "gap/g-0_875", "gap/g-1_000"]],
]);

/**
 * What the check looks for. A kind that blocks makes a position unusable. The
 * others are counted, because a position with them can still be used.
 */
export const KINDS = new Map([
  ["anchor", { label: "anchor missed", blocks: true,
    meaning: "Regular density does not give a medium object the height the product asked for." }],
  ["order", { label: "size falls", blocks: true,
    meaning: "A field gets smaller from one size to the next." }],
  ["fields", { label: "fields swap", blocks: true,
    meaning: "Two fields of one row change places, for example an icon becomes larger than its box." }],
  ["line", { label: "text does not fit", blocks: true,
    meaning: "A line of text is taller than the box or field that holds it. Text does not follow density." }],
  ["merged", { label: "sizes merge", blocks: true,
    meaning: "Two neighbouring sizes of a box, icon or control differ today and become equal." }],
  ["still", { label: "no effect", blocks: true,
    meaning: "A size role that contracts use has the same step as in regular density. Counted per role." }],
  ["gaps", { label: "gaps merge", blocks: false,
    meaning: "Two neighbouring sizes of a gap or padding differ today and become equal. Height and text still tell the sizes apart." }],
  ["sums", { label: "sums break", blocks: false,
    meaning: "Parts that add up to another value today no longer do, because each one is rounded alone." }],
  ["odd", { label: "odd size", blocks: false,
    meaning: "A size lands on an odd step, so an even mark centred in it starts on half a pixel." }],
  ["target", { label: `target under ${MIN_TARGET}`, blocks: false,
    meaning: "An interactive target is lower than the WCAG 2.2 SC 2.5.8 minimum and depends on one of its exceptions, such as spacing." }],
]);

/**
 * Contracts whose `box` stands beside the text instead of holding it: a checkbox
 * or radio next to its label, or an alert's icon next to its heading. The text
 * may be taller than such a box.
 */
export const BOX_BESIDE_TEXT = new Set([
  "Alert Inline", "Alert Popup", "Checkbox Label", "Checkbox Text", "Radio Label", "Radio Text",
]);

/**
 * Fields drawn by Button Inner. Its contract puts the target at 140% of the
 * footprint, so the recorded field is smaller than the target.
 */
export const HALO = 1.4;
export const HALO_FIELDS = new Map([
  ["Alert Inline", "box"], ["Alert Popup", "box"], ["Alert Popup Timer", "box"],
  ["Drawer", "close_button"], ["Modal", "close_button"],
  ["Input Search", "clear_icon"], ["Select", "clear"], ["Table Cell Heading", "control"],
]);

/** Values that the contracts describe as the sum of others. `borders` counts border widths. */
export const SUMS = [
  {
    whole: ["Switcher", "box"], borders: 2,
    parts: [["Switcher Item", "box", 1], ["Switcher", "padding_y", 2]],
    meaning: "a Switcher as tall as the other controls of its size",
  },
  {
    whole: ["Select", "padding_inline"], borders: 0,
    parts: [["Dropdown", "list_padding_inline", 1], ["Dropdown Item Default", "padding_inline", 1]],
    meaning: "the text of a Select and of its options on one vertical line",
  },
];

// ---------------------------------------------------------------------------
// The authored record

export function loadDensity(root) {
  const file = path.join(root, DENSITY_FILE);
  if (!existsSync(file)) return null;
  const document = parse(readFileSync(file, "utf8"), { filename: DENSITY_FILE });
  const map = (value) => (value instanceof Map ? value : new Map());
  const anchor = map(document.get("anchor"));
  // A misspelled `manual` would otherwise be dropped without a word.
  const extra = (node, known, at = "") =>
    [...map(node).keys()].filter((key) => !known.includes(key)).map((key) => `${at}${key}`);
  return {
    unknown: [
      ...extra(document, ["source", "anchor", "densities", "rounding"]),
      ...extra(anchor, ["role", "candidates"], "anchor."),
      ...[...map(document.get("densities"))].flatMap(([name, data]) => extra(data, ["ratio", "manual"], `${name}.`)),
    ],
    source: Object.fromEntries(map(document.get("source"))),
    anchor: { role: anchor.get("role"), candidates: anchor.get("candidates") ?? [] },
    densities: new Map([...map(document.get("densities"))].map(([name, data]) => [name, {
      ratio: map(data).get("ratio"),
      manual: new Map([...map(map(data).get("manual"))].map(([at, steps]) => [at, map(steps)])),
    }])),
    rounding: document.get("rounding"),
  };
}

/** Role and scale values the calculation starts from. */
export function readBase(collections) {
  const names = (collection) => [...(collections.find((c) => c.name === collection)?.tokens.keys() ?? [])];
  const measure = (collection, name) => resolve(collections, collection, name, "default").value;
  return {
    measure,
    scale: names("dimension-scale")
      .map((name) => ({ name, value: measure("dimension-scale", name) }))
      .sort((a, b) => a.value - b.value),
    roles: names("dimension").map((role) => ({
      role, group: role.split("/")[0], value: measure("dimension", role),
    })),
  };
}

/** `40` → `s-5_000`: a step is named by its ratio to the base of 8 (FND-SPACING-01). */
export const stepName = (value) => `s-${(value / 8).toFixed(3).replace(".", "_")}`;

const localRole = (address) => String(address).replace(/^dimension\//, "");

/** The anchor's value today, which is the default anchor. */
export function defaultAnchor(density, base) {
  return base.roles.find(({ role }) => role === localRole(density.anchor.role))?.value;
}

export function validateDensity(density, collections) {
  if (!density) return [];
  const errors = [];
  const fail = (message) => errors.push(`${DENSITY_FILE}: ${message}`);
  const base = readBase(collections);
  const roles = new Set(base.roles.map(({ role }) => `dimension/${role}`));
  const steps = new Set(base.scale.map(({ name }) => `dimension-scale/${name}`));

  for (const key of density.unknown ?? []) fail(`unknown key "${key}".`);
  if (!density.source?.decided) fail("the record needs the date of its decision.");

  const { role, candidates } = density.anchor;
  const today = defaultAnchor(density, base);
  if (!roles.has(role) || !String(role).startsWith("dimension/size/")) {
    fail(`anchor.role must name an existing dimension/size role, not ${JSON.stringify(role)}.`);
  }
  if (!Array.isArray(candidates) || !candidates.length) {
    fail("anchor.candidates needs at least one value.");
  } else {
    for (const value of candidates) {
      if (!Number.isInteger(value) || value <= 0 || value % 2) {
        fail(`anchor candidate ${JSON.stringify(value)} must be a positive even whole number.`);
      }
    }
    if (candidates.some((value, i) => i && value <= candidates[i - 1])) {
      fail("anchor candidates must be in rising order, without repeats.");
    }
    if (today !== undefined && !candidates.includes(today)) {
      fail(`anchor candidates must include ${today}, the value the anchor role has today.`);
    }
  }

  const names = [...density.densities.keys()];
  if (names.join() !== DENSITIES.join()) {
    fail(`densities must be ${DENSITIES.join(", ")}, in that order, not ${names.join(", ") || "empty"}.`);
  }
  const ratios = [...density.densities.values()].map(({ ratio }) => ratio);
  if (ratios.some((ratio) => !Number.isFinite(ratio) || ratio <= 0)) {
    fail("every density needs a ratio above zero.");
  } else if (ratios.some((ratio, i) => i && ratio <= ratios[i - 1])) {
    fail("the ratios must rise from one density to the next.");
  }
  if (density.densities.get("regular")?.ratio !== 1) fail("the ratio of regular must be 1.");

  const rule = ROUNDING_RULES.get(density.rounding);
  if (!rule) {
    fail(`rounding must be one of ${[...ROUNDING_RULES.keys()].join(", ")}, not ${JSON.stringify(density.rounding)}.`);
  } else if (rule.dense) {
    const missing = scaleFor(base, rule).filter(({ name }) => !steps.has(`dimension-scale/${name}`));
    if (missing.length) {
      fail(`rounding "${density.rounding}" needs steps that dimension-scale does not have: ` +
        `${missing.map(({ value }) => value).join(", ")}.`);
    }
  }

  for (const [name, { manual }] of density.densities) {
    for (const [at, entries] of manual) {
      const where = `${name}.manual."${at}"`;
      if (!candidates.map(String).includes(at)) fail(`${where} is not an anchor candidate.`);
      if (name === "regular" && Number(at) === today) {
        fail(`${where} would change today's values, which regular density at the default anchor must keep.`);
      }
      for (const [from, to] of entries) {
        if (!roles.has(from)) fail(`${where}: "${from}" is not a dimension role.`);
        if (!steps.has(to)) fail(`${where}: "${to}" is not a step of dimension-scale.`);
      }
    }
  }
  return errors;
}

// ---------------------------------------------------------------------------
// The contracts

/**
 * The size rows of every contract, with each field sorted by the shape of its
 * value: a `dimension` role, a line height, or a raw number. A font size is only
 * checked to exist. Any other value is an error: skipping it would hide a field
 * from the check.
 */
export function readContracts(entries, base) {
  const known = new Map(base.roles.map(({ role, value }) => [role, value]));
  const contracts = [];
  for (const entry of entries) {
    const sizes = entry.sizingModel?.sizes;
    if (!Array.isArray(sizes) || !sizes.length) continue;
    contracts.push({
      id: entry.id,
      interactive: ["trigger", "input"].includes(entry.role),
      rows: sizes.map(({ size, ...fields }) => {
        const row = { size, roles: new Map(), lines: new Map(), numbers: new Map() };
        for (const [field, value] of Object.entries(fields)) {
          const where = `${entry.id}, ${size}: ${field}`;
          if (typeof value === "number") row.numbers.set(field, value);
          else if (/^(size\/s-|gap\/g-)/.test(value)) {
            if (!known.has(value)) throw new Error(`${where} is "${value}", which is not a dimension role.`);
            row.roles.set(field, value);
          } else if (/^(size|line height)\//.test(value)) {
            let measure;
            try {
              measure = base.measure("font", value);
            } catch {
              throw new Error(`${where} is "${value}", which is not a font token.`);
            }
            if (value.startsWith("line height/")) row.lines.set(field, measure);
          } else {
            throw new Error(`${where} is ${JSON.stringify(value)}, not a token name or a number.`);
          }
        }
        return row;
      }),
    });
  }
  return contracts;
}

/** The field that holds a line of text, where the row has one. */
function textContainer(contract, row) {
  if (BOX_BESIDE_TEXT.has(contract.id) || !row.lines.has("line_height")) return null;
  return ["box", "field_height", "height"].find((field) => row.roles.has(field)) ?? null;
}

/** Every field that holds different roles in two neighbouring sizes. */
function* neighbours(contract) {
  for (let i = 1; i < contract.rows.length; i++) {
    const [before, after] = [contract.rows[i - 1], contract.rows[i]];
    for (const [field, to] of after.roles) {
      const from = before.roles.get(field);
      if (from && from !== to) yield { field, from, to, size: `${before.size} – ${after.size}` };
    }
  }
}

/** What the contracts ask of the size roles: the lowest height, and which roles must differ. */
export function contractLimits(contracts) {
  const floors = new Map();
  const apart = [];
  for (const contract of contracts) {
    for (const row of contract.rows) {
      const field = textContainer(contract, row);
      if (!field) continue;
      const role = row.roles.get(field);
      floors.set(role, Math.max(floors.get(role) ?? 0, row.lines.get("line_height")));
    }
    for (const { from, to } of neighbours(contract)) {
      if (from.startsWith("size/") && to.startsWith("size/")) apart.push([from, to]);
    }
  }
  return { floors, apart };
}

// ---------------------------------------------------------------------------
// The alias table

function scaleFor(base, rule) {
  if (!rule.dense) return base.scale;
  const values = new Set(base.scale.map(({ value }) => value));
  for (let value = 10; value <= DENSE_LIMIT; value += 2) values.add(value);
  return [...values].sort((a, b) => a - b).map((value) => ({ name: stepName(value), value }));
}

/** The nearest value; of two equally near ones, the larger. */
function nearest(target, values) {
  return values.reduce((best, value) => (Math.abs(value - target) <= Math.abs(best - target) ? value : best));
}

/**
 * The nearest even steps at which the contracts still hold.
 *
 * Rounding each role alone lets two sizes fall on one step, or a box end up lower
 * than its text. This looks at the size roles together. It takes the steps with
 * the smallest total deviation from the formula, under four conditions: the order
 * of the roles stays, the roles in `apart` differ, no role goes below its floor,
 * and the anchor role keeps its nearest step. The deviation is relative and
 * squared, so one large correction costs more than several small ones. Of two equal
 * results it takes the larger steps, as `nearest` does.
 *
 * The search goes role by role in rising order. For each step it keeps the best
 * way to reach it, together with the first role that shares the step: that is
 * enough to know whether two roles that must differ would meet.
 *
 * @returns {Map<string, number> | null} null where no set of steps holds
 */
function fit(sizes, steps, { floors, apart }, anchorRole) {
  const at = new Map(sizes.map(({ role }, i) => [role, i]));
  const lastConflict = sizes.map(() => -1);
  for (const pair of apart) {
    const [low, high] = pair.map((role) => at.get(role)).sort((a, b) => a - b);
    lastConflict[high] = Math.max(lastConflict[high], low);
  }

  let reached = [{ step: -1, first: 0, cost: 0, path: [] }];
  sizes.forEach(({ role, target }, i) => {
    const best = new Map();
    steps.forEach((value, step) => {
      if (value < (floors.get(role) ?? 0)) return;
      if (role === anchorRole && value !== nearest(target, steps)) return;
      for (const from of reached) {
        if (from.step > step || (from.step === step && from.first <= lastConflict[i])) continue;
        const first = from.step === step ? from.first : i;
        const cost = from.cost + ((value - target) / target) ** 2;
        const key = `${step}/${first}`;
        if (!best.has(key) || cost <= best.get(key).cost) {
          best.set(key, { step, first, cost, path: [...from.path, value] });
        }
      }
    });
    reached = [...best.values()];
  });
  if (!reached.length) return null;
  const { path: chosen } = reached.reduce((a, b) => (b.cost <= a.cost ? b : a));
  return new Map(sizes.map(({ role }, i) => [role, chosen[i]]));
}

/**
 * One alias table: for every `dimension` role, the exact result of the formula
 * and the step it takes. `manual` maps full role addresses to full step addresses
 * and wins over the rule.
 *
 * @returns {Map<string, {target: number, value: number, step: string}> | null}
 */
export function aliasTable(base, { anchorRole, anchor, ratio, rule: id, limits, manual = new Map() }) {
  const rule = ROUNDING_RULES.get(id);
  if (!rule) throw new Error(`unknown rounding rule "${id}"`);
  const today = base.roles.find(({ role }) => role === anchorRole).value;
  const roles = base.roles.map((entry) => ({
    // Without this, 16 × 0.8 is 12.8 plus a floating-point rest that can break a tie.
    ...entry, target: Number(((entry.value * anchor * ratio) / today).toFixed(6)),
  }));
  const steps = scaleFor(base, rule).map(({ value }) => value);

  let fitted = new Map();
  if (rule.fitted) {
    const sizes = roles.filter(({ group }) => group === "size").sort((a, b) => a.value - b.value);
    fitted = fit(sizes, steps.filter((value) => value > 0 && value % 2 === 0), limits, anchorRole);
    if (!fitted) return null;
  }

  const byStep = new Map(base.scale.map(({ name, value }) => [`dimension-scale/${name}`, value]));
  return new Map(roles.map(({ role, target }) => {
    const byHand = manual.get(`dimension/${role}`);
    const value = byHand ? byStep.get(byHand) : fitted.get(role) ?? nearest(target, steps);
    return [role, { target, value, step: byHand ?? `dimension-scale/${stepName(value)}` }];
  }));
}

// ---------------------------------------------------------------------------
// The check

/** The heights a person can hit in one row, with the field each comes from. */
function targets(contract, row, valueOf) {
  const found = [];
  const value = (field) => (row.roles.has(field) ? valueOf(row.roles.get(field)) : 0);
  if (contract.interactive) {
    const line = row.lines.get("line_height") ?? 0;
    const own = ["box", "field_height", "track"].find((field) => row.roles.has(field));
    const padding = ["padding_block", "padding_y"].find((field) => row.roles.has(field));
    if (own) found.push([own, Math.max(value(own), line)]);
    else if (padding) found.push(["row", 2 * value(padding) + Math.max(line, value("icon"), value("control"))]);
  }
  const halo = HALO_FIELDS.get(contract.id);
  if (row.roles.has(halo)) found.push([halo, Number((HALO * value(halo)).toFixed(2))]);
  return found;
}

/**
 * Checks one table against every contract.
 *
 * @param {object} options
 * @param {Map|null} options.table    the table to check; null fails outright
 * @param {number} options.anchor     the anchor the product asked for
 * @param {boolean} options.isRegular
 * @param {Map|null} options.regular  the regular table at the same anchor, to compare a density with
 * @returns {{works: boolean, counts: Map<string, number>, findings: object[]}}
 */
export function checkTable(base, contracts, { table, anchor, anchorRole, isRegular, regular = null }) {
  const counts = new Map([...KINDS.keys()].map((kind) => [kind, 0]));
  const findings = [];
  if (!table) return { works: false, solved: false, counts, findings };
  const add = (kind, contract, size, text, roles = []) => {
    counts.set(kind, counts.get(kind) + 1);
    findings.push({ kind, contract, size, text, roles });
  };
  const before = new Map(base.roles.map(({ role, value }) => [role, value]));
  const now = (role) => table.get(role).value;
  const byId = new Map(contracts.map((contract) => [contract.id, contract]));

  if (isRegular && now(anchorRole) !== anchor) {
    add("anchor", null, null, `${anchor} becomes ${now(anchorRole)}`);
  }

  const used = new Map();
  for (const contract of contracts) {
    for (const { field, from, to, size } of neighbours(contract)) {
      const rising = before.get(to) > before.get(from);
      if (rising && now(to) < now(from)) {
        add("order", contract.id, size, `${field} falls from ${now(from)} to ${now(to)}`);
      } else if (before.get(from) !== before.get(to) && now(from) === now(to)) {
        add(from.startsWith("size/") ? "merged" : "gaps", contract.id, size, field, [from, to]);
      }
    }
    for (const row of contract.rows) {
      const fields = [...row.roles];
      fields.forEach(([a, roleA], i) => {
        if (roleA.startsWith("size/")) {
          used.set(roleA, (used.get(roleA) ?? new Set()).add(contract.id));
          if (now(roleA) % 2) add("odd", contract.id, row.size, `${a} ${now(roleA)}`);
        }
        for (const [b, roleB] of fields.slice(i + 1)) {
          const was = before.get(roleA) - before.get(roleB);
          if (was * (now(roleA) - now(roleB)) < 0) {
            add("fields", contract.id, row.size, `${a} ${now(roleA)}, ${b} ${now(roleB)}`);
          }
        }
      });

      const container = textContainer(contract, row);
      if (container && now(row.roles.get(container)) < row.lines.get("line_height")) {
        add("line", contract.id, row.size,
          `${container} ${now(row.roles.get(container))}, line ${row.lines.get("line_height")}`);
      }

      const today = new Map(targets(contract, row, (role) => before.get(role)));
      for (const [field, height] of targets(contract, row, now)) {
        if (height >= MIN_TARGET) continue;
        add("target", contract.id, row.size, `${field} ${height}, today ${today.get(field)}`);
      }
    }
  }

  if (!isRegular && regular) {
    for (const [role, ids] of used) {
      if (now(role) === regular.get(role).value) {
        add("still", null, null, `${role} stays ${now(role)}: ${[...ids].join(", ")}`);
      }
    }
  }

  const border = base.measure("border", "width/normal");
  for (const { whole, parts, borders, meaning } of SUMS) {
    if (![whole, ...parts].every(([id]) => byId.has(id))) continue;
    const read = ([id, field], i) => now(byId.get(id).rows[i].roles.get(field));
    byId.get(whole[0]).rows.forEach((row, i) => {
      const sum = parts.reduce((total, part) => total + read(part, i) * part[2], borders * border);
      if (sum !== read(whole, i)) {
        add("sums", whole[0], row.size, `${whole[1]} ${read(whole, i)}, parts ${sum} (${meaning})`);
      }
    });
  }

  const works = [...KINDS].every(([kind, { blocks }]) => !blocks || counts.get(kind) === 0);
  return { works, solved: true, counts, findings };
}

/**
 * Every density at one anchor under one rule: its table and the result of the
 * check. `ratios` replaces the recorded ratios, for a comparison. Manual steps
 * were judged against the recorded rule and ratios, so they apply only there.
 */
export function resolveAnchor(base, density, contracts, { anchor, rule = density.rounding, ratios = null }) {
  const anchorRole = localRole(density.anchor.role);
  const limits = contractLimits(contracts);
  const table = (ratio, manual) => aliasTable(base, { anchorRole, anchor, ratio, rule, limits, manual });
  const manual = (name) =>
    rule === density.rounding && !ratios ? density.densities.get(name)?.manual.get(String(anchor)) : undefined;

  const regular = table(1, manual("regular"));
  const wanted = ratios ?? new Map([...density.densities].map(([name, { ratio }]) => [name, ratio]));
  return new Map([...wanted].map(([name, ratio]) => {
    const own = ratio === 1 ? regular : table(ratio, manual(name));
    return [name, {
      ratio, table: own,
      ...checkTable(base, contracts, { table: own, anchor, anchorRole, isRegular: ratio === 1, regular }),
    }];
  }));
}

/** The five values of a ladder in a table, and how uneven its steps are. */
export function ladder(table, name) {
  const values = LADDERS.get(name).map((role) => table.get(role).value);
  const steps = values.slice(1).map((value, i) => value - values[i]);
  return { values, spread: Math.max(...steps) - Math.min(...steps) };
}
