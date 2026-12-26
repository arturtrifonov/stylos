// The one ladder that sizes and densities share, what every size and gap becomes on
// it, and whether every contract still holds there and can be read.
//
// A step of the ladder is one object height with its icon and its text. A size picks
// a step, and a density moves that choice down or up: medium in compact is the same
// step as small in regular. tokens/_density.yaml holds the decisions: what a product
// may choose, and what Stylos holds.
//
// Sizes have four levels: the allowed numbers, the steps of a density, the rows that a
// size gives, and the properties of a component. Each one points to the one before it.
//
// A contract names roles such as `size/s-3_000`, and the same role is the object of
// one size and the icon of another. On the ladder these two move apart, so the tables
// here give a role one value per size.
//
// No size is built from it yet. tools/version-report.mjs, tokens:check, the reader of
// looks and the tests use it, and nothing here writes a file.

import { existsSync, readFileSync } from "node:fs";
import path from "node:path";

import { parse } from "./yaml.mjs";
import { resolve } from "./tokens.mjs";

export const DENSITY_FILE = "tokens/_density.yaml";
export const DENSITIES = ["compact", "regular", "spacious"];
export const SIZES = ["extra small", "small", "medium", "large", "extra large"];
/** The density of a page that names none, and of a new frame in Figma. So every product has it. */
export const ALWAYS = "regular";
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

/** The space step that all others are named after: the padding of a medium input. */
export const CENTRE = 1000;

/** The rows that the ladder is built from: the icon and the text of the reference object. */
const LADDER_ROWS = { element: ["height", "object/icon"], text: ["text", "object/text/1100"] };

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

const LEVEL_KEYS = {
  scale: ["even_steps_to", "min_object", "min_text", "space"],
  density: ["shift", "anchor", "space"],
  size: ["height", "text", "space"],
};

/**
 * Level 4 in a contract: the sizes that a look may name, and where each one points. The
 * first three are groups of level 3, a space may also be a step, and a radius a radius.
 */
export const LOOK_SIZES = {
  height: "height", padding: "space", padding_block: "space", padding_end: "space", gap: "space", line_gap: "space",
  icon: "height", icon_secondary: "height", text: "text", text_secondary: "text",
  label_gap: "space", label_padding: "space", band_padding: "space", band_gap: "space", back_padding: "space", radius: "radius",
};
/** The name of the property in the record, such as "text secondary". */
export const sizeName = (key) => key.replaceAll("_", " ");

/**
 * The record. A component keeps its level 4 in its contract, so the contracts that have a
 * look are read with it. A family shares one group, as every input field does.
 */
export function loadDensity(root, contracts = []) {
  const file = path.join(root, DENSITY_FILE);
  if (!existsSync(file)) return null;
  const document = parse(readFileSync(file, "utf8"), { filename: DENSITY_FILE });
  const map = (value) => (value instanceof Map ? value : new Map());
  const settings = map(document.get("settings"));
  const [anchor, difference, system] = [map(settings.get("anchor")), map(settings.get("difference")), map(document.get("system"))];
  const [scale, density, written] = Object.keys(LEVEL_KEYS).map((level) => map(system.get(level)));
  const size = Object.fromEntries(LEVEL_KEYS.size.map((group) => [group, map(written.get(group))]));
  // A misspelled key would otherwise be dropped without a word.
  const extra = (node, known, at = "") =>
    [...node.keys()].filter((key) => !known.includes(key)).map((key) => `${at}${key}`);
  return {
    unknown: [
      ...extra(document, ["source", "settings", "system"]),
      ...extra(settings, ["anchor", "difference"], "settings."),
      ...extra(anchor, ["role", "candidates"], "settings.anchor."),
      ...extra(difference, ["candidates"], "settings.difference."),
      ...extra(system, [...Object.keys(LEVEL_KEYS), "about", "component"], "system."),
      ...Object.entries(LEVEL_KEYS).flatMap(([level, known]) => extra(map(system.get(level)), known, `system.${level}.`)),
    ],
    source: Object.fromEntries(map(document.get("source"))),
    anchor: { role: anchor.get("role"), candidates: anchor.get("candidates") ?? [] },
    difference: { candidates: difference.get("candidates") ?? [] },
    system: {
      // Level 1, the allowed numbers.
      even_steps_to: scale.get("even_steps_to"),
      min_object: scale.get("min_object"),
      min_text: scale.get("min_text"),
      line: scale.get("space") ?? [],
      // Level 2, the steps of a density.
      densities: map(density.get("shift")),
      spacesAt: density.get("anchor"),
      spaces: new Map([...map(density.get("space"))].map(([name, value]) => [Number(name), value])),
      // Levels 3 and 4, the rows of a size and the properties of a component.
      size,
      about: map(system.get("about")),
      component: withLooks(new Map([...map(system.get("component"))].map(([name, properties]) => [name, map(properties)])), contracts),
      // The ladder is built from these two, so they are not written a second time.
      ...Object.fromEntries(Object.entries(LADDER_ROWS).map(([key, [group, name]]) => [key, size[group].get(name)])),
    },
  };
}

/** Level 4 from the contracts, before what the record still holds. */
function withLooks(written, contracts) {
  const component = new Map();
  for (const { id, family, look } of contracts) {
    if (!look) continue;
    const name = (family ?? id).toLowerCase();
    if (written.has(name)) throw new Error(`${DENSITY_FILE}: system.component.${name} is already in the contract of ${id}.`);
    const properties = component.get(name) ?? component.set(name, new Map()).get(name);
    for (const key of Object.keys(LOOK_SIZES).filter((size) => look[size] !== undefined)) {
      const property = sizeName(key);
      if (properties.has(property) && properties.get(property) !== look[key]) {
        throw new Error(`${id}: look.${key} is ${look[key]}, and another ${family} has ${properties.get(property)}.`);
      }
      properties.set(property, look[key]);
    }
  }
  return new Map([...component, ...written]);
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

  const { system } = density;
  for (const key of ["even_steps_to", "min_object", "min_text"]) {
    const value = system[key];
    if (!Number.isInteger(value) || value <= 0 || value % 2) fail(`system.scale.${key} must be a positive even whole number.`);
  }
  const names = [...system.densities.keys()];
  if (names.join() !== DENSITIES.join()) {
    fail(`system.density.shift must have ${DENSITIES.join(", ")}, in that order, not ${names.join(", ") || "nothing"}.`);
  }
  const shifts = [...system.densities.values()];
  if (!shifts.every(Number.isInteger)) fail("every density needs a whole number of steps from regular.");
  else if (!rising(shifts)) fail("the densities must rise by at least one step each.");
  if (system.densities.get("regular") !== 0) fail("regular must be 0 steps from itself.");
  errors.push(...spaceErrors(density, base), ...sizeErrors(system), ...componentErrors(system, collections));
  return errors;
}

/** Levels 1 and 2: the values a space may take, and the steps with their values at one anchor. */
function spaceErrors({ anchor, system }, base) {
  const errors = [];
  const fail = (message) => errors.push(`${DENSITY_FILE}: ${message}`);
  const { line, spaces, spacesAt } = system;
  const [names, values] = [[...spaces.keys()], [...spaces.values()]];
  const rising = (list) => list.length > 0 && list.every((value, i) => value > 0 && (!i || value > list[i - 1]));
  if (!rising(line)) fail("system.scale.space must rise from above 0, without repeats.");
  for (const value of line) {
    if (!base.scale.some((step) => step.value === value)) fail(`system.scale.space has ${JSON.stringify(value)}, which dimension-scale does not have.`);
  }
  if (!(spacesAt > 0)) fail("system.density.anchor must be the anchor that the values of the steps are written for.");
  if (!rising(names)) fail("the names in system.density.space must rise from above 0, without repeats.");
  if (!rising(values)) fail("the values in system.density.space must rise from above 0, without repeats.");
  if (!spaces.has(CENTRE)) fail(`system.density.space must have ${CENTRE}, the step that the others are named after.`);
  for (const [name, value] of spaces) {
    if (!line.includes(value)) fail(`space/${name} is ${JSON.stringify(value)}, which system.scale.space does not have.`);
  }
  if (errors.length || !Array.isArray(anchor.candidates)) return errors;

  const shift = Math.max(...system.densities.values());
  for (const height of anchor.candidates) {
    for (const [name, value] of spacesOf(system, { anchor: height, shift })) {
      if (value === undefined) fail(`space/${name} has no value at anchor ${height}: system.scale.space ends at ${line.at(-1)}.`);
    }
  }
  return errors;
}

/** Level 3: every row is a part of the object or a run of steps, and its number says which. */
function sizeErrors({ spaces, size, about }) {
  const errors = [];
  const fail = (group, name, message) => errors.push(`${DENSITY_FILE}: system.size.${group}.${name} ${message}`);
  if (size.height.get("object/height") !== 1) fail("height", "object/height", "must be 1, because every other row is a part of it.");
  for (const [group, name] of Object.values(LADDER_ROWS)) {
    if (!size[group].has(name)) fail(group, name, "is missing, and the ladder is built from it.");
  }
  const usual = size.text.get(`object/text/${CENTRE}`);
  if (!usual) fail("text", `object/text/${CENTRE}`, "is missing, and the other texts are named after it.");
  for (const group of ["height", "text"]) {
    for (const [name, part] of size[group]) {
      if (!(part > 0 && part <= 1)) fail(group, name, "must be above 0 and not above 1.");
      const [, number] = /\/(\d+)$/.exec(name) ?? [];
      const ratio = Math.round((part / usual) * 10) * 100;
      if (usual && number && Number(number) !== ratio) fail(group, name, `must be named by its ratio to the usual text, ${ratio}.`);
    }
  }
  for (const [name, step] of size.space) {
    const [, number] = /\/(\d+)$/.exec(name) ?? [];
    if (number && Number(number) !== step) fail("space", name, `must take the step it is named after, not ${JSON.stringify(step)}.`);
    const run = runOf(spaces, step);
    if (run.length !== SIZES.length || !run.every((value) => spaces.has(value))) {
      fail("space", name, `needs a step for each of the ${SIZES.length} sizes.`);
    } else if (run.some((value, i) => i && value < run[i - 1])) fail("space", name, "must not fall from one size to the next.");
  }
  const rows = Object.values(size).flatMap((group) => [...group.keys()]);
  for (const name of rows) if (!about.get(name)) errors.push(`${DENSITY_FILE}: system.about.${name} is missing, and a designer reads it in Figma.`);
  for (const name of about.keys()) if (!rows.includes(name)) errors.push(`${DENSITY_FILE}: system.about.${name} is not a row of system.size.`);
  return errors;
}

/** Level 4: a property points to a row of level 3, to one step for all sizes, or to a radius. */
function componentErrors({ spaces, size, component }, collections) {
  const rows = new Set(Object.values(size).flatMap((group) => [...group.keys()]));
  const radii = collections.find(({ name }) => name === "radius")?.tokens ?? new Map();
  return [...component].flatMap(([id, properties]) => [...properties].filter(([, target]) => {
    const [, step] = /^space\/(\d+)$/.exec(target) ?? [];
    const [, radius] = /^radius\/(.+)$/.exec(target) ?? [];
    return !(step ? spaces.has(Number(step)) : radius ? radii.has(radius) : rows.has(target));
  }).map(([property, target]) => `${DENSITY_FILE}: system.component.${id}.${property} points to ${JSON.stringify(target)}, ` +
    "which is not a row of system.size, a step of system.density.space or a radius."));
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
 * The values that are nearest to the targets taken together, while each one is larger
 * than the one before it. Only the lowest value may repeat, where there is nothing below
 * it to take. Of two equally near values, the larger, as everywhere here.
 */
function spread(targets, values) {
  // For each value, the best way to reach it with the targets seen so far.
  let ways = values.map(() => ({ cost: 0, path: [] }));
  const better = (a, b) => (!a || b.cost < a.cost ? b : a);
  targets.forEach((target, n) => {
    ways = values.map((value, i) => {
      const before = n ? ways.filter((way, k) => way && (k < i || (k === 0 && i === 0))).reduce(better, null) : ways[i];
      const tie = value > target ? 1e-6 : 0;
      return before && { cost: before.cost + Math.abs(value - target) - tie, path: [...before.path, value] };
    });
  });
  return ways.filter(Boolean).reduce(better, null)?.path ?? [];
}

/**
 * Level 2: every space step at one anchor and density. A step grows with the anchor, and
 * a density moves it to its neighbour. The lowest step has none below and keeps its value,
 * and the highest takes the next allowed value.
 */
export function spacesOf({ line, spaces, spacesAt }, { anchor, shift = 0 }) {
  const values = spread([...spaces.values()].map((value) => round((value * anchor) / spacesAt)), line);
  const last = line.indexOf(values.at(-1));
  return new Map([...spaces.keys()].map((name, i) => {
    const past = i + shift - (values.length - 1);
    return [name, past > 0 ? line[last + past] : values[Math.max(0, i + shift)]];
  }));
}

/** The steps that a row of spaces gives to the five sizes. One step stands for medium, and the others are its neighbours. */
export function runOf(spaces, step) {
  if (Array.isArray(step)) return step;
  const names = [...spaces.keys()];
  return SIZES.map((_, i) => names[names.indexOf(step) - MEDIUM + i]);
}

/**
 * Level 3 in one density: every row, with a value for each size. A height takes the
 * nearest even step, a text the nearest size that `font` has, and a space its own step.
 */
export function sizeRows(base, system, { ladder, anchor, shift }) {
  const even = steps(base, system).filter((value) => value > 0 && value % 2 === 0);
  const fonts = base.fonts.map(({ value }) => value);
  const own = stepsOf(ladder, system, shift);
  const { height, text, space } = system.size;
  const spaces = spacesOf(system, { anchor, shift });
  return new Map([
    ...[...height].map(([name, part]) => [name, own.map(({ object }) => nearest(round(object * part), even))]),
    ...[...text].map(([name, part]) => [name, own.map(({ object }) => Math.max(system.min_text, nearest(round(object * part), fonts)))]),
    ...[...space].map(([name, step]) => [name, runOf(system.spaces, step).map((value) => spaces.get(value))]),
  ]);
}

/** Level 4 in one density: every property with what it points to and its value for each size. */
export function componentRows(base, system, { ladder, anchor, shift }) {
  const rows = sizeRows(base, system, { ladder, anchor, shift });
  const spaces = spacesOf(system, { anchor, shift });
  const valuesOf = (target) => {
    const [, group, name] = /^(space|radius)\/(.+)$/.exec(target) ?? [];
    if (!group) return rows.get(target);
    return SIZES.map(() => (group === "space" ? spaces.get(Number(name)) : base.measure("radius", name)));
  };
  return new Map([...system.component].flatMap(([id, properties]) =>
    [...properties].map(([property, target]) => [`${id}/${property}`, { target, values: valuesOf(target) }])));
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
