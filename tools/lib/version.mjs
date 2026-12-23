// The one ladder that sizes and densities share, what every size and gap becomes on
// it, and whether every contract still holds there and can be read.
//
// A step of the ladder is one object height with its icon and its text. A size picks
// a step, and a density moves that choice down or up: medium in compact is the same
// step as small in regular. tokens/_density.yaml holds the decisions: what a product
// may choose, and what Stylos holds.
//
// A contract names roles such as `size/s-3_000`, and the same role is the object of
// one size and the icon of another. On the ladder these two move apart, so the tables
// here give a role one value per size.
//
// Nothing is built from it yet. tools/version-report.mjs, tokens:check and the tests
// use it, and nothing here writes a file.

import { existsSync, readFileSync } from "node:fs";
import path from "node:path";

import { parse } from "./yaml.mjs";
import { resolve } from "./tokens.mjs";

export const DENSITY_FILE = "tokens/_density.yaml";
export const DENSITIES = ["compact", "regular", "spacious"];
export const SIZES = ["extra small", "small", "medium", "large", "extra large"];
const MEDIUM = SIZES.indexOf("medium");

/** The minimum target size in CSS pixels, WCAG 2.2 SC 2.5.8. */
export const MIN_TARGET = 24;

/**
 * What still reads well, judged on the reference object. Text takes between 0.4 and
 * 0.6 of the height, an icon has at least 3 px above and below it, and two
 * neighbouring steps differ by at least 4 px. The two lowest steps are exempt from the
 * last one: the owner accepted that they come close where they meet the lowest object.
 */
export const READING = { text: [0.4, 0.6], air: 3, apart: 4 };

/** The object whose text and icon set the parts for all others. */
export const REFERENCE = "Button";

/** The recommended level rows of FND-SIZING-07, and the gap run used beside them. */
export const LADDERS = new Map([
  ["Object", ["size/s-3_000", "size/s-4_000", "size/s-5_000", "size/s-6_000", "size/s-7_000"]],
  ["Element", ["size/s-2_000", "size/s-2_500", "size/s-3_000", "size/s-3_500", "size/s-4_000"]],
  ["Primitive", ["size/s-1_500", "size/s-1_750", "size/s-2_000", "size/s-2_250", "size/s-2_500"]],
  ["Gap", ["gap/g-0_500", "gap/g-0_625", "gap/g-0_750", "gap/g-0_875", "gap/g-1_000"]],
]);

/**
 * What the check looks for. A kind that blocks makes a setting unusable. The others
 * are counted, because a setting with them can still be used.
 */
export const KINDS = new Map([
  ["anchor", { label: "anchor missed", blocks: true,
    meaning: "Regular density does not give a medium object the height the product asked for." }],
  ["order", { label: "size falls", blocks: true,
    meaning: "A field gets smaller from one size to the next." }],
  ["fields", { label: "fields swap", blocks: true,
    meaning: "Two fields of one row change places, for example an icon becomes larger than its box." }],
  ["line", { label: "text does not fit", blocks: true,
    meaning: "A line of text is taller than the box or field that holds it." }],
  ["merged", { label: "sizes merge", blocks: true,
    meaning: "Two neighbouring sizes of a box, icon or control differ today and become equal." }],
  ["part", { label: "text out of proportion", blocks: true,
    meaning: `The text of a ${REFERENCE} takes less than ${READING.text[0]} or more than ${READING.text[1]} of its height.` }],
  ["mark", { label: "icon out of proportion", blocks: true,
    meaning: `The icon of a ${REFERENCE} is smaller than its text, or has less than ${READING.air} px above and below it.` }],
  ["close", { label: "sizes too close", blocks: true,
    meaning: `Two neighbouring steps, apart from the lowest two, differ by less than ${READING.apart} px.` }],
  ["gaps", { label: "gaps merge", blocks: false,
    meaning: "Two neighbouring sizes of a gap or padding differ today and become equal. Height and text still tell the sizes apart." }],
  ["sums", { label: "sums break", blocks: false,
    meaning: "Parts that add up to another value today no longer do, because each one is rounded alone." }],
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

const SYSTEM_KEYS = ["densities", "rows", "min_object", "min_text", "even_steps_to"];
const ROW_GROUPS = ["size", "text", "gap"];

export function loadDensity(root) {
  const file = path.join(root, DENSITY_FILE);
  if (!existsSync(file)) return null;
  const document = parse(readFileSync(file, "utf8"), { filename: DENSITY_FILE });
  const map = (value) => (value instanceof Map ? value : new Map());
  const settings = map(document.get("settings"));
  const [anchor, difference, system] = [map(settings.get("anchor")), map(settings.get("difference")), map(document.get("system"))];
  const written = map(system.get("rows"));
  const rows = Object.fromEntries(ROW_GROUPS.map((group) => [group, map(written.get(group))]));
  // A misspelled key would otherwise be dropped without a word.
  const extra = (node, known, at = "") =>
    [...node.keys()].filter((key) => !known.includes(key)).map((key) => `${at}${key}`);
  return {
    unknown: [
      ...extra(document, ["source", "settings", "system"]),
      ...extra(settings, ["anchor", "difference"], "settings."),
      ...extra(anchor, ["role", "candidates"], "settings.anchor."),
      ...extra(difference, ["candidates"], "settings.difference."),
      ...extra(system, SYSTEM_KEYS, "system."),
      ...extra(written, ROW_GROUPS, "system.rows."),
    ],
    source: Object.fromEntries(map(document.get("source"))),
    anchor: { role: anchor.get("role"), candidates: anchor.get("candidates") ?? [] },
    difference: { candidates: difference.get("candidates") ?? [] },
    system: {
      ...Object.fromEntries(SYSTEM_KEYS.map((key) => [key, system.get(key)])),
      densities: map(system.get("densities")),
      rows,
      // The ladder is built from these two, so they are not written a second time.
      element: rows.size.get("element"),
      text: rows.text.get("label"),
    },
  };
}

/** Role, scale and text values that the calculation starts from. */
export function readBase(collections) {
  const names = (collection) => [...(collections.find((c) => c.name === collection)?.tokens.keys() ?? [])];
  const measure = (collection, name) => resolve(collections, collection, name, "default").value;
  const rising = (a, b) => a.value - b.value;
  return {
    measure,
    scale: names("dimension-scale").map((name) => ({ name, value: measure("dimension-scale", name) })).sort(rising),
    roles: names("dimension").map((role) => ({ role, group: role.split("/")[0], value: measure("dimension", role) })),
    // A text size with the line height it has in each kind of text.
    fonts: names("font").filter((name) => name.startsWith("size/")).map((name) => {
      const key = name.slice("size/".length);
      return {
        key, value: measure("font", name),
        lines: new Map(names("font").filter((line) => line.startsWith("line height/") && line.endsWith(`/${key}`))
          .map((line) => [line.split("/")[1], measure("font", line)])),
      };
    }).sort(rising),
  };
}

/** Every combination of the values a product may choose. */
export const allSettings = (density) => density.anchor.candidates.flatMap((anchor) =>
  density.difference.candidates.map((difference) => ({ anchor, difference })));

export function validateDensity(density, collections) {
  if (!density) return [];
  const errors = [];
  const fail = (message) => errors.push(`${DENSITY_FILE}: ${message}`);
  const base = readBase(collections);
  const rising = (values) => values.every((value, i) => !i || value > values[i - 1]);

  for (const key of density.unknown ?? []) fail(`unknown key "${key}".`);
  if (!density.source?.decided) fail("the record needs the date of its decision.");

  const { role, candidates } = density.anchor;
  const today = base.roles.find((entry) => `dimension/${entry.role}` === role && entry.group === "size")?.value;
  if (today === undefined) {
    fail(`settings.anchor.role must name an existing dimension/size role, not ${JSON.stringify(role)}.`);
  }
  if (!Array.isArray(candidates) || !candidates.length) {
    fail("settings.anchor.candidates needs at least one value.");
  } else {
    for (const value of candidates) {
      if (!Number.isInteger(value) || value <= 0 || value % 2) {
        fail(`anchor candidate ${JSON.stringify(value)} must be a positive even whole number.`);
      }
    }
    if (!rising(candidates)) fail("anchor candidates must be in rising order, without repeats.");
    if (today !== undefined && !candidates.includes(today)) {
      fail(`anchor candidates must include ${today}, the value the anchor role has today.`);
    }
  }

  const differences = density.difference.candidates;
  if (!Array.isArray(differences) || !differences.length) {
    fail("settings.difference.candidates needs at least one value.");
  } else {
    // At a third, the lowest step of compact would have no height left.
    for (const value of differences) {
      if (!(value > 0 && value < 1 / 3)) fail(`difference ${JSON.stringify(value)} must be above 0 and below a third.`);
    }
    if (!rising(differences)) fail("differences must be in rising order, without repeats.");
  }

  const { densities, rows, element, text, ...pixels } = density.system;
  const names = [...densities.keys()];
  if (names.join() !== DENSITIES.join()) {
    fail(`system.densities must be ${DENSITIES.join(", ")}, in that order, not ${names.join(", ") || "empty"}.`);
  }
  const shifts = [...densities.values()];
  if (!shifts.every(Number.isInteger)) fail("every density needs a whole number of steps from regular.");
  else if (!rising(shifts)) fail("the densities must rise by at least one step each.");
  if (densities.get("regular") !== 0) fail("regular must be 0 steps from itself.");
  for (const [key, value] of Object.entries({ "size.element": element, "text.label": text })) {
    if (!(value > 0 && value < 1)) fail(`system.rows.${key} must be a part of the object, between 0 and 1.`);
  }
  if (rows.size.get("object") !== 1) fail("system.rows.size.object must be 1, because every other row is a part of it.");
  for (const group of ROW_GROUPS) {
    for (const [name, part] of rows[group]) {
      if (!(part > 0 && part <= 1)) fail(`system.rows.${group}.${name} must be above 0 and not above 1.`);
      if (group === "gap" && name !== `gap-${round(part * 100)}`) {
        fail(`system.rows.gap.${name} must be named by its part in percent, gap-${round(part * 100)}.`);
      }
    }
  }
  for (const [key, value] of Object.entries(pixels)) {
    if (!Number.isInteger(value) || value <= 0 || value % 2) fail(`system.${key} must be a positive even whole number.`);
  }
  return errors;
}

// ---------------------------------------------------------------------------
// The contracts

/**
 * The size rows of every contract, with each field sorted by the shape of its
 * value: a `dimension` role, a line height, a text size, or a raw number. Any other
 * value is an error: skipping it would hide a field from the check.
 */
export function readContracts(entries, base) {
  const roles = new Set(base.roles.map(({ role }) => role));
  const fonts = new Map(base.fonts.map((font) => [font.key, font]));
  const contracts = [];
  for (const entry of entries) {
    const sizes = entry.sizingModel?.sizes;
    if (!Array.isArray(sizes) || !sizes.length) continue;
    if (sizes.map(({ size }) => size).join() !== SIZES.join()) {
      throw new Error(`${entry.id} must have the sizes ${SIZES.join(", ")}, in that order.`);
    }
    contracts.push({
      id: entry.id,
      interactive: ["trigger", "input"].includes(entry.role),
      rows: sizes.map(({ size, ...fields }) => {
        const row = { size, roles: new Map(), lines: new Map(), texts: new Map(), numbers: new Map() };
        for (const [field, value] of Object.entries(fields)) {
          const where = `${entry.id}, ${size}: ${field}`;
          const [, text] = /^size\/([\d_]+)$/.exec(value) ?? [];
          const [, kind, line] = /^line height\/([^/]+)\/([\d_]+)$/.exec(value) ?? [];
          if (typeof value === "number") row.numbers.set(field, value);
          else if (/^(size\/s-|gap\/g-)/.test(value)) {
            if (!roles.has(value)) throw new Error(`${where} is "${value}", which is not a dimension role.`);
            row.roles.set(field, value);
          } else if (text || line) {
            if (!(text ? fonts.has(text) : fonts.get(line)?.lines.has(kind))) {
              throw new Error(`${where} is "${value}", which is not a font token.`);
            }
            if (text) row.texts.set(field, text);
            else row.lines.set(field, { kind, key: line });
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
    for (const [field, to] of contract.rows[i].roles) {
      const from = contract.rows[i - 1].roles.get(field);
      if (from && from !== to) yield { field, from, to, i };
    }
  }
}

/** The object, icon and text of the reference object today, one entry per size. */
export function readReference(base, contracts) {
  const contract = contracts.find(({ id }) => id === REFERENCE);
  const value = (role) => base.roles.find((entry) => entry.role === role).value;
  return contract.rows.map(({ roles, texts }) => ({
    object: roles.get("box"), element: roles.get("icon"),
    height: value(roles.get("box")), icon: value(roles.get("icon")),
    text: base.fonts.find(({ key }) => key === texts.get("font_size")).value,
  }));
}

// ---------------------------------------------------------------------------
// The tables

/** The nearest value; of two equally near ones, the larger. */
const nearest = (target, values) =>
  values.reduce((best, value) => (Math.abs(value - target) <= Math.abs(best - target) ? value : best));

function above(value, values) {
  const step = values.find((candidate) => candidate > value);
  if (step === undefined) throw new Error(`no step above ${value}`);
  return step;
}

/** The nearest steps in rising order. Where two would be equal, the larger size moves up. */
const climb = (targets, values, lowest) => targets.reduce((steps, target) => {
  const step = Math.max(lowest, nearest(target, values));
  return [...steps, steps.length && step <= steps.at(-1) ? above(steps.at(-1), values) : step];
}, []);

const round = (value) => Number(value.toFixed(6));

/** Every value a gap may take, in rising order. A size takes the even ones. */
export const steps = (base, system) => [...new Set([
  ...base.scale.map(({ value }) => value),
  ...Array.from({ length: Math.floor((system.even_steps_to - 8) / 2) }, (_, i) => 10 + i * 2),
])].sort((a, b) => a - b);

/** The line height of a text size. A heading has none for the smallest sizes and takes the one of running text. */
export function lineHeight(base, kind, size) {
  const { lines } = base.fonts.find(({ value }) => value === size);
  return lines.get(kind) ?? lines.get("text");
}

/**
 * The ladder at one setting: every step that some size takes in some density, from the
 * lowest up. The middle size of regular is the anchor, and each step away from it adds
 * or takes off the same difference.
 */
export function buildLadder(base, { anchor, difference, system }) {
  const even = steps(base, system).filter((value) => value > 0 && value % 2 === 0);
  const shifts = [...system.densities.values()];
  const lowest = Math.min(...shifts) - MEDIUM;
  const count = SIZES.length + Math.max(...shifts) - Math.min(...shifts);

  const targets = Array.from({ length: count }, (_, n) => round(anchor * (1 + (lowest + n) * difference)));
  const objects = climb(targets, even, system.min_object);
  const texts = climb(objects.map((height) => height * system.text), base.fonts.map(({ value }) => value), system.min_text);
  return objects.map((object, n) => ({
    step: n + 1, target: targets[n], object, icon: nearest(round(object * system.element), even), text: texts[n],
  }));
}

/**
 * Every row at one step of the ladder. A size takes the nearest even step, a text the
 * nearest size that `font` has, and a gap the nearest whole pixel. A primitive holds
 * text, so it is never smaller than the smallest text.
 */
export function rowsOf(base, system, { object }) {
  const even = steps(base, system).filter((value) => value > 0 && value % 2 === 0);
  const fonts = base.fonts.map(({ value }) => value);
  const take = {
    size: (name, exact) => Math.max(name === "primitive" ? system.min_text : 0, nearest(exact, even)),
    text: (_, exact) => Math.max(system.min_text, nearest(exact, fonts)),
    gap: (_, exact) => Math.round(exact),
  };
  return new Map(ROW_GROUPS.flatMap((group) =>
    [...system.rows[group]].map(([name, part]) => [name, take[group](name, round(object * part))])));
}

/** The space on each side of a part that sits in the middle of a larger one. */
export const spaceAround = (outer, inner) => (outer - inner) / 2;

/** The steps that a density gives to the five sizes. */
export const stepsOf = (ladder, system, shift) =>
  ladder.slice(shift - Math.min(...system.densities.values())).slice(0, SIZES.length);

/**
 * One density at one setting: every role and every text size, for each size.
 *
 * The object, the icon and the text come from the step of that size. Every other role
 * moves as much as the object does, and every other text as much as the text does.
 *
 * A size takes the nearest even step. Rounding each role alone lets two sizes fall on
 * one value, or a box end up lower than its text, so a value then moves up while a
 * contract needs it: to hold its line, to differ from the size below it, or to keep
 * the order of its row. Values only move up, so this ends.
 */
export function densityTable(base, contracts, { ladder, shift, system }) {
  const all = steps(base, system);
  const even = all.filter((value) => value > 0 && value % 2 === 0);
  const texts = base.fonts.map(({ value }) => value);
  const today = readReference(base, contracts);
  const own = stepsOf(ladder, system, shift);

  const sizes = SIZES.map((size, i) => {
    const { object, element, height, text: textToday } = today[i];
    const { step, target, object: now, icon, text } = own[i];
    return {
      size, step, target, text,
      roles: new Map(base.roles.map(({ role, group, value }) => {
        const exact = role === object ? now : role === element ? icon : round((value * now) / height);
        return [role, { target: exact, value: nearest(exact, group === "size" ? even : all) }];
      })),
      texts: new Map(texts.map((value) => [value,
        Math.max(Math.min(value, system.min_text), nearest(round((value * text) / textToday), texts))])),
    };
  });
  const table = { shift, sizes };

  const before = new Map(base.roles.map(({ role, value }) => [role, value]));
  const cell = (i, role) => sizes[i].roles.get(role);
  const rules = [];
  for (const contract of contracts) {
    contract.rows.forEach((row, i) => {
      const field = textContainer(contract, row);
      if (field) {
        const line = lineOf(base, table, i, row.lines.get("line_height"));
        const box = cell(i, row.roles.get(field));
        if (box.value < line) box.value = even.find((value) => value >= line);
      }
      const inRow = [...row.roles.values()].filter((role) => role.startsWith("size/"));
      for (const low of inRow) {
        for (const high of inRow) {
          if (before.get(low) < before.get(high)) rules.push([cell(i, low), cell(i, high), false]);
        }
      }
    });
    for (const { from, to, i } of neighbours(contract)) {
      if (before.get(from) < before.get(to)) rules.push([cell(i - 1, from), cell(i, to), from.startsWith("size/")]);
    }
  }
  for (let moved = true; moved;) {
    moved = false;
    for (const [low, high, apart] of rules) {
      if (high.value > low.value || (!apart && high.value === low.value)) continue;
      high.value = apart ? above(low.value, even) : low.value;
      moved = true;
    }
  }

  table.objects = today.map(({ object }, i) => cell(i, object).value);
  table.icons = today.map(({ element }, i) => cell(i, element).value);
  return table;
}

/** The line height that a contract's line token has in one size of a table. */
function lineOf(base, table, i, { kind, key }) {
  const size = base.fonts.find((font) => font.key === key).value;
  return lineHeight(base, kind, table.sizes[i].texts.get(size));
}

/** Today's values in the same shape, to check them by the same rules. */
export function todayTable(base, contracts) {
  const today = readReference(base, contracts);
  return {
    shift: 0, objects: today.map(({ height }) => height), icons: today.map(({ icon }) => icon),
    sizes: SIZES.map((size, i) => ({
      size, step: i + 2, target: today[i].height, text: today[i].text,
      roles: new Map(base.roles.map(({ role, value }) => [role, { target: value, value }])),
      texts: new Map(base.fonts.map(({ value }) => [value, value])),
    })),
  };
}

// ---------------------------------------------------------------------------
// The check

/** The heights a person can hit in one row, with the field each comes from. */
function targets(contract, row, valueOf, line) {
  const found = [];
  const value = (field) => (row.roles.has(field) ? valueOf(row.roles.get(field)) : 0);
  if (contract.interactive) {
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
 * Checks one table against every contract, and the reference object against READING.
 *
 * @param {object} options
 * @param {object} options.table        a result of densityTable or todayTable
 * @param {number} [options.anchor]     the anchor to compare with; regular density only
 * @returns {{works: boolean, counts: Map<string, number>, findings: object[]}}
 */
export function checkTable(base, contracts, { table, anchor }) {
  const counts = new Map([...KINDS.keys()].map((kind) => [kind, 0]));
  const findings = [];
  const add = (kind, contract, size, text) => {
    counts.set(kind, counts.get(kind) + 1);
    findings.push({ kind, contract, size, text });
  };
  const before = new Map(base.roles.map(({ role, value }) => [role, value]));
  const now = (i, role) => table.sizes[i].roles.get(role).value;
  const byId = new Map(contracts.map((contract) => [contract.id, contract]));
  const { objects, icons } = table;

  // -- the contracts
  for (const contract of contracts) {
    for (const { field, from, to, i } of neighbours(contract)) {
      const [low, high, size] = [now(i - 1, from), now(i, to), `${SIZES[i - 1]} – ${SIZES[i]}`];
      if (before.get(to) <= before.get(from)) continue;
      if (high < low) add("order", contract.id, size, `${field} falls from ${low} to ${high}`);
      else if (high === low) add(from.startsWith("size/") ? "merged" : "gaps", contract.id, size, `${field} is ${low} in both`);
    }
    contract.rows.forEach((row, i) => {
      const fields = [...row.roles];
      fields.forEach(([a, roleA], n) => {
        for (const [b, roleB] of fields.slice(n + 1)) {
          if ((before.get(roleA) - before.get(roleB)) * (now(i, roleA) - now(i, roleB)) < 0) {
            add("fields", contract.id, row.size, `${a} ${now(i, roleA)}, ${b} ${now(i, roleB)}`);
          }
        }
      });
      const line = row.lines.has("line_height") ? lineOf(base, table, i, row.lines.get("line_height")) : 0;
      const container = textContainer(contract, row);
      if (container && now(i, row.roles.get(container)) < line) {
        add("line", contract.id, row.size, `${container} ${now(i, row.roles.get(container))}, line ${line}`);
      }
      for (const [field, height] of targets(contract, row, (role) => now(i, role), line)) {
        if (height < MIN_TARGET) add("target", contract.id, row.size, `${field} ${height}`);
      }
    });
  }
  const border = base.measure("border", "width/normal");
  for (const { whole, parts, borders, meaning } of SUMS) {
    if (![whole, ...parts].every(([id]) => byId.has(id))) continue;
    SIZES.forEach((size, i) => {
      const read = ([id, field]) => now(i, byId.get(id).rows[i].roles.get(field));
      const sum = parts.reduce((total, part) => total + read(part) * part[2], borders * border);
      if (sum !== read(whole)) add("sums", whole[0], size, `${whole[1]} ${read(whole)}, parts ${sum} (${meaning})`);
    });
  }

  // -- the reference object
  if (anchor !== undefined && objects[MEDIUM] !== anchor) {
    add("anchor", REFERENCE, "medium", `${anchor} becomes ${objects[MEDIUM]}`);
  }
  SIZES.forEach((size, i) => {
    const [height, icon, text] = [objects[i], icons[i], table.sizes[i].text];
    const [low, high] = READING.text;
    if (text < low * height || text > high * height) add("part", REFERENCE, size, `text ${text} in ${height}`);
    if (icon < text || (height - icon) / 2 < READING.air) add("mark", REFERENCE, size, `icon ${icon} in ${height}, text ${text}`);
    if (i && table.sizes[i].step > 2 && height - objects[i - 1] < READING.apart) add("close", REFERENCE, `${SIZES[i - 1]} – ${size}`, `${objects[i - 1]} and ${height}`);
  });

  const works = [...KINDS].every(([kind, { blocks }]) => !blocks || counts.get(kind) === 0);
  return { works, counts, findings };
}

/** Every density at one setting: its table and the result of the check. `system` replaces recorded values, for a comparison. */
export function resolveSetting(base, density, contracts, { anchor, difference, system: other = {} }) {
  const system = { ...density.system, ...other };
  const ladder = buildLadder(base, { anchor, difference, system });
  return new Map([...system.densities].map(([name, shift]) => {
    const table = densityTable(base, contracts, { ladder, shift, system });
    return [name, { ...table, ...checkTable(base, contracts, { table, anchor: shift === 0 ? anchor : undefined }) }];
  }));
}

/** The five values of one of LADDERS in a table. */
export const levelRow = (table, name) => LADDERS.get(name).map((role, i) => table.sizes[i].roles.get(role).value);
