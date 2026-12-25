// The library that a Figma file needs, as plain data: the variables, the shadows and the
// component sets. tools/figma/apply.mts draws a file from it, and nothing here talks to
// Figma.
//
// A value is a number, a colour such as "#4338ca" or "#4338ca@0.04", a text, or the name
// of another variable with its collection, such as "size:object/height".

import { readFileSync } from "node:fs";
import path from "node:path";

import { property } from "../build-css.mjs";
import { RECIPES } from "../recipes/index.mjs";
import { connect } from "../recipes/shared.mjs";
import { INNER, lookErrors, overhang, readVocabulary } from "./look.mjs";
import { composeFigmaDescription } from "./registry.mjs";
import { ALWAYS, TODAY, applySetting } from "./setting.mjs";
import { resolve } from "./tokens.mjs";
import { SIZES, buildLadder, loadDensity, readBase, runOf, sizeRows, spacesOf } from "./version.mjs";

export const NOTE = "Made by Stylos from the contract. A change made here by hand is lost when the library is made again.";

const THEMES = ["light", "dark"];
/** The first mode is the one that a component of a designer gets without a choice. */
const SIZE_MODES = ["medium", ...SIZES.filter((size) => size !== "medium")];
/** Which fields in Figma offer a variable. An empty list offers it nowhere. */
const SCOPES = {
  height: ["WIDTH_HEIGHT"], text: ["FONT_SIZE", "LINE_HEIGHT"], space: ["GAP"], radius: ["CORNER_RADIUS"], border: ["STROKE_FLOAT"],
  "color/surface": ["FRAME_FILL", "SHAPE_FILL"], "color/background": ["FRAME_FILL", "SHAPE_FILL"],
  "color/text": ["TEXT_FILL", "SHAPE_FILL"], "color/border": ["STROKE_COLOR"], "color/shadow": [],
  "font/family": ["FONT_FAMILY"], "font/weight": ["FONT_WEIGHT"], "font/letter spacing": ["LETTER_SPACING"],
};

const code = (...parts) => `var(${property(...parts)})`;
/** The variable of a colour in a shadow. A colour that is no role has its name from Figma. */
const shadowColor = ({ ref, variable }) => ref?.replace("color/", "") ?? variable.toLowerCase();

/**
 * The variables that hold colours. Each theme has a palette of its own, without modes
 * (figma/foundations.md): Figma chooses the mode of every collection on its own, so with
 * one palette a designer would have to switch the theme twice.
 */
function colorCollections(collections, styles) {
  const own = (name) => [...collections.find((collection) => collection.name === name).tokens.keys()];
  const value = (collection, name) => (theme) => {
    const { value: hex, alpha, chain } = resolve(collections, collection, name, theme);
    // A variable cannot point to a colour and change its opacity, so such a colour is a value.
    if (alpha !== 1) return `${hex}@${alpha}`;
    return chain[1]?.replace("palette/", `palette.${theme}:`) ?? hex;
  };
  // Only a shadow uses such a colour, so nothing in Figma offers it.
  const inShadows = [...styles.values()].flatMap(({ layers }) => layers.map(({ color }) => color)).filter(({ ref }) => !ref);
  return {
    color: {
      modes: THEMES,
      variables: Object.fromEntries([
        ...own("color").map((name) => [name, {
          values: THEMES.map(value("color", name)), scopes: SCOPES[`color/${name.split("/")[0]}`], code: code("color", name),
        }]),
        ...inShadows.map((color) => [shadowColor(color), { values: THEMES.map((theme) => `${color.values.get(theme)}@${color.alpha}`), scopes: [] }]),
      ]),
    },
    ...Object.fromEntries(THEMES.map((theme) => [`palette.${theme}`, {
      modes: ["default"],
      variables: Object.fromEntries(own("palette").map((name) =>
        [name, { values: [value("palette", name)(theme)], scopes: [], code: code("palette", theme, name) }])),
    }])),
  };
}

/** The variables that are the same in every size, density and theme. */
function plainCollection(collections, name, scopesOf, keep = () => true) {
  const { tokens } = collections.find((collection) => collection.name === name);
  return {
    modes: ["default"],
    variables: Object.fromEntries([...tokens].filter(([token]) => keep(token)).map(([token, { values }]) =>
      [token, { values: [values.get("default")], scopes: scopesOf(token), code: code(name, token) }])),
  };
}

/** The four levels of sizes (tokens/_density.yaml), each pointing only to the one before it. */
function sizeCollections(base, system, { anchor, difference, densities: chosen }) {
  const ladder = buildLadder(base, { anchor, difference, system });
  // Figma gives the first mode to every new frame.
  const densities = [ALWAYS, ...chosen.filter((density) => density !== ALWAYS)];
  const at = densities.map((density) => {
    const shift = system.densities.get(density);
    return { rows: sizeRows(base, system, { ladder, anchor, shift }), spaces: spacesOf(system, { anchor, shift }) };
  });
  const numbers = new Set();
  const number = (value) => {
    numbers.add(value);
    return `scale:px ${value}`;
  };

  const density = {};
  const size = {};
  const kinds = new Map(Object.entries(system.size).flatMap(([kind, rows]) => [...rows.keys()].map((name) => [name, kind])));
  const ICONS = ["icon", "icon secondary"];
  const icons = new Set([...system.component.values()].flatMap((properties) => ICONS.map((name) => properties.get(name))).filter(Boolean));
  // A text with a line under it stands level with the icon beside it.
  const beside = new Map([...system.component.values()].filter((properties) => properties.has("line gap"))
    .map((properties) => [properties.get("text"), properties.get("icon")]));
  /** A row that has its own number in each size and density, so it needs a step for each size. */
  const measured = (name, values, more) => {
    SIZES.forEach((one, i) => { density[`${name}/${one}`] = { values: values.map((list) => list[i]), scopes: [] }; });
    size[name] = { values: SIZE_MODES.map((one) => `density:${name}/${one}`), ...more };
  };

  for (const step of system.spaces.keys()) {
    density[`space/${step}`] = { values: at.map(({ spaces }) => number(spaces.get(step))), scopes: SCOPES.space };
  }
  // Rows of one group stand together: object, then element, and so on. Figma keeps the
  // order in which variables are made and gives no way to change it.
  const names = ["height", "space", "text"].flatMap((kind) => [...system.size[kind].keys()]);
  const groups = [...new Set(names.map((name) => name.split("/")[0]))];
  for (const name of groups.flatMap((group) => names.filter((row) => row.split("/")[0] === group))) {
    const kind = kinds.get(name);
    const more = { scopes: SCOPES[kind], code: code(name), about: system.about.get(name) };
    if (kind === "space") {
      const run = runOf(system.spaces, system.size.space.get(name));
      size[name] = { values: SIZE_MODES.map((one) => `density:space/${run[SIZES.indexOf(one)]}`), ...more };
      continue;
    }
    const values = at.map(({ rows }) => rows.get(name));
    measured(name, values.map((list) => list.map(number)), more);
    if (icons.has(name)) {
      measured(`${name} place`, values.map((list) => list.map((icon) => icon - overhang(icon))), {
        scopes: [], about: "For the drawing only: the place of an icon in its row. It is narrower than the icon, because the drawing has empty sides",
      });
    }
    if (beside.has(name)) {
      measured(`${name} inset`, at.map(({ rows }) => rows.get(beside.get(name)).map((icon, i) => (icon - rows.get(name)[i]) / 2)), {
        scopes: [], about: "For the drawing only: the space above and below a text that stands level with an icon",
      });
    }
  }

  const component = {};
  for (const [id, properties] of system.component) for (const [name, target] of properties) {
    const [, group, rest] = /^(space|radius)\/(.+)$/.exec(target) ?? [];
    component[`${id}/${name}`] = {
      values: [group === "space" ? `density:${target}` : group ? `radius:${rest}` : `size:${target}`],
      scopes: SCOPES[group ?? kinds.get(target)],
      // A step has no name in CSS, because no row of a size stands for it.
      ...(group === "space" ? {} : { code: code(target) }),
    };
    if (ICONS.includes(name)) component[`${id}/${name} place`] = { values: [`size:${target} place`], scopes: [] };
    if (name === "text" && properties.has("line gap")) component[`${id}/text inset`] = { values: [`size:${target} inset`], scopes: [] };
  }

  const scale = Object.fromEntries([...numbers].sort((a, b) => a - b).map((value) => [`px ${value}`, { values: [value], scopes: [] }]));
  return {
    component: { modes: ["default"], variables: component },
    size: { modes: SIZE_MODES, variables: size },
    density: { modes: densities, variables: density },
    scale: { modes: ["default"], hidden: true, variables: scale },
  };
}

/**
 * The shadow of each layer: every level up to it in the base colour, and its own once more
 * in the main one. After them come the shadows that are recorded whole, such as the halo of
 * a focused field.
 */
function shadows({ tokens }, styles) {
  const at = (kind, level) => tokens.get(`shadow/${kind}/level-${level}`)?.values.get("default");
  const levels = [...tokens.keys()].flatMap((name) => /^shadow\/elevation\/level-(\d+)$/.exec(name)?.[1] ?? []).map(Number);
  const one = (color) => (level) => ({ color: `color:shadow/${color}`, y: at("elevation", level), blur: at("elevation", level), spread: at("spread", level) });
  return Object.fromEntries([
    ...levels.map((level) => [`elevation/${level}`, [...levels.filter((other) => other <= level).map(one("base")), one("primary")(level)]]),
    ...[...styles].map(([name, { layers }]) => [name, layers.map(({ color, x, y, blur, spread }) =>
      ({ color: `color:${shadowColor(color)}`, ...(x ? { x } : {}), y, blur, spread }))]),
  ]);
}

/** A component that stands inside another one comes before it, because Figma needs it there first. */
function inOrder(made) {
  const ordered = new Set();
  const add = (entry) => {
    for (const key of INNER) if (entry.look[key]) add(connect(entry, made).inner(key));
    ordered.add(entry);
  };
  made.forEach(add);
  return [...ordered];
}

/**
 * The whole library of one product. Its tokens come from `applySetting`. `icons` are
 * drawings by name: the outline of a 960 square, as lib/icon-preset.mjs draws it. An icon
 * slot starts with the first one, and the others are the marks that a look names.
 */
export function renderLibrary(root, entries, { setting, collections, effectStyles } = applySetting(root, TODAY), icons = {}) {
  const vocabulary = readVocabulary(root);
  const made = entries.filter(({ look }) => look);
  const errors = made.flatMap((entry) => lookErrors(entry, vocabulary));
  if (errors.length) throw new Error(errors.join("\n"));

  const base = readBase(collections);
  const { system } = loadDensity(root, entries);
  const measure = (collection, name) => collections.find((item) => item.name === collection).tokens.get(name).values.get("default");
  measure.nameOf = (collection, value) => [...collections.find((item) => item.name === collection).tokens]
    .find(([, { values }]) => values.get("default") === value)?.[0];

  const { color, ...palettes } = colorCollections(collections, effectStyles);
  const { component, size, density, scale } = sizeCollections(base, system, setting);
  return {
    format: "stylos-figma-library",
    // The plugin draws a library of its own release or of an earlier one.
    release: JSON.parse(readFileSync(path.join(root, "package.json"), "utf8")).version,
    settings: setting,
    font: measure("font", "family/normal"),
    // In the order in which a designer sees them.
    collections: {
      color, component, size, density,
      radius: plainCollection(collections, "radius", () => SCOPES.radius),
      border: plainCollection(collections, "border", () => SCOPES.border),
      font: plainCollection(collections, "font", (name) => SCOPES[`font/${name.split("/")[0]}`], (name) => `font/${name.split("/")[0]}` in SCOPES),
      ...palettes, scale,
    },
    shadows: shadows(collections.find(({ name }) => name === "effect"), effectStyles),
    icons,
    sets: inOrder(made).flatMap((entry) => RECIPES[entry.look.made_as].sets(entry, {
      own: (name) => `component:${(entry.family ?? entry.id).toLowerCase()}/${name}`,
      measure,
      ...connect(entry, made),
      description: [composeFigmaDescription(entry), NOTE].filter(Boolean).join("\n\n"),
    })),
  };
}
