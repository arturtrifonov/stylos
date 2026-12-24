// The library that a Figma file needs, as plain data: the variables, the shadows and the
// component sets. tools/figma/apply.mjs draws a file from it, and nothing here talks to
// Figma.
//
// A value is a number, a colour such as "#4338ca" or "#4338ca@0.04", a text, or the name
// of another variable with its collection, such as "size:object/height".

import { property } from "../build-css.mjs";
import { FOCUS, MADE_AS, PLACES, colorAt, iconsOf, lookErrors, overhang, readVocabulary, valuesOf } from "./look.mjs";
import { composeFigmaDescription } from "./registry.mjs";
import { loadCanonical, resolve } from "./tokens.mjs";
import { SIZES, buildLadder, loadDensity, readBase, runOf, sizeRows, spacesOf } from "./version.mjs";

/** The setting that Stylos has today. Which one a new product starts with is not decided. */
export const TODAY = { anchor: 40, difference: 0.2 };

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

/**
 * The variables that hold colours. Each theme has a palette of its own, without modes
 * (figma/foundations.md): Figma chooses the mode of every collection on its own, so with
 * one palette a designer would have to switch the theme twice.
 */
function colorCollections(collections) {
  const own = (name) => [...collections.find((collection) => collection.name === name).tokens.keys()];
  const value = (collection, name) => (theme) => {
    const { value: hex, alpha, chain } = resolve(collections, collection, name, theme);
    // A variable cannot point to a colour and change its opacity, so such a colour is a value.
    if (alpha !== 1) return `${hex}@${alpha}`;
    return chain[1]?.replace("palette/", `palette.${theme}:`) ?? hex;
  };
  return {
    color: {
      modes: THEMES,
      variables: Object.fromEntries(own("color").map((name) => [name, {
        values: THEMES.map(value("color", name)), scopes: SCOPES[`color/${name.split("/")[0]}`], code: code("color", name),
      }])),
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
function sizeCollections(base, system, { anchor, difference }) {
  const ladder = buildLadder(base, { anchor, difference, system });
  const densities = ["regular", ...[...system.densities.keys()].filter((density) => density !== "regular")];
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
  const icons = new Set([...system.component.values()].map((properties) => properties.get("icon")).filter(Boolean));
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
    if (name === "icon") component[`${id}/icon place`] = { values: [`size:${target} place`], scopes: [] };
  }

  const scale = Object.fromEntries([...numbers].sort((a, b) => a - b).map((value) => [`px ${value}`, { values: [value], scopes: [] }]));
  return {
    component: { modes: ["default"], variables: component },
    size: { modes: SIZE_MODES, variables: size },
    density: { modes: densities, variables: density },
    scale: { modes: ["default"], hidden: true, variables: scale },
  };
}

/** The shadow of each layer: every level up to it in the base colour, and its own once more in the main one. */
function shadows({ tokens }) {
  const at = (kind, level) => tokens.get(`shadow/${kind}/level-${level}`)?.values.get("default");
  const levels = [...tokens.keys()].flatMap((name) => /^shadow\/elevation\/level-(\d+)$/.exec(name)?.[1] ?? []).map(Number);
  const one = (color) => (level) => ({ color: `color:shadow/${color}`, y: at("elevation", level), blur: at("elevation", level), spread: at("spread", level) });
  return Object.fromEntries(levels.map((level) =>
    [`elevation/${level}`, [...levels.filter((other) => other <= level).map(one("base")), one("primary")(level)]]));
}

const title = (text) => text.replaceAll(/(^| )\w/g, (letter) => letter.toUpperCase());

/** How each kind of control is drawn: a set for every variant, and one tree of parts for all of a set. */
const DRAWN_AS = {
  button(entry, { family, measure }) {
    const { look } = entry;
    const { states } = MADE_AS.button;
    const own = (name) => `component:${family}/${name}`;
    const of = (name) => entry.api.find((item) => item.name === name);
    const axes = { tone: valuesOf(entry, "tone"), size: valuesOf(entry, "size"), state: states };
    const icons = new Map(iconsOf(entry).map((icon) => [icon.name, icon]));

    // The ring stands away from the button, so its corner is rounder by that distance.
    const [offset, corner] = [measure("border", FOCUS.offset), measure("radius", look.radius.replace("radius/", ""))];
    const round = measure.nameOf("radius", corner + offset);
    if (!round) throw new Error(`${entry.file}: no radius is ${corner + offset}, which the focus ring needs around ${look.radius}`);

    const parts = look.parts.map((name) => {
      const icon = icons.get(name);
      if (!icon) return { type: "text", name, property: name, size: own("text"), weight: "font:weight/emphasis", color: "text", upper: look.text_case === "uppercase" };
      // An icon at an edge has a narrower place and hangs out of it, towards that edge.
      const place = icon.side ? { width: own("icon place"), align: icon.side === "start" ? "end" : "start" } : { width: own("icon"), align: "start" };
      return { type: "icon", name, property: name, shownBy: icon.shownBy, size: own("icon"), color: "text", ...place };
    });
    const colors = (variant) => Object.fromEntries(axes.tone.flatMap((tone) => states.map((state) => {
      const { layer } = look.colors[variant];
      const ref = (place) => colorAt(look, place, { variant, tone, state });
      return [`${tone}/${state}`, {
        ...Object.fromEntries(PLACES.map((place) => [place, ref(place) && `color:${ref(place)}`])),
        shadow: layer && state !== "disabled" ? `elevation/${layer}` : null,
      }];
    })));

    return valuesOf(entry, "variant").map((variant) => ({
      page: entry.id,
      name: `${entry.id} ${title(variant)}`,
      description: [composeFigmaDescription(entry), NOTE].filter(Boolean).join("\n\n"),
      axes,
      start: { tone: of("tone").default, size: of("size").default, state: states[0] },
      // The size of a variant switches the variables, so all sizes use the same ones.
      mode: { collection: "size", axis: "size" },
      properties: [
        { name: "is focused", type: "BOOLEAN", value: false },
        ...look.parts.flatMap((name) => {
          const icon = icons.get(name);
          if (!icon) return [{ name, type: "TEXT", value: of(name).default }];
          return [...(icon.shownBy ? [{ name: icon.shownBy, type: "BOOLEAN", value: of(icon.shownBy).default }] : []), { name, type: "INSTANCE_SWAP" }];
        }),
      ],
      colorsBy: ["tone", "state"],
      colors: colors(variant),
      frame: { height: own("height"), padding: own("padding"), gap: own("gap"), radius: own("radius"), fill: "fill", border: "border", shadow: "shadow" },
      parts: [...parts, {
        type: "ring", name: "focus", shownBy: "is focused", offset, radius: `radius:${round}`,
        color: `color:${FOCUS.color}`, width: `border:${FOCUS.width}`, notIn: { state: ["disabled"] },
      }],
    }));
  },
};

/**
 * The whole library at one setting. `icons` are the drawings that an icon slot starts
 * with, by name: the outline of a 960 square, as lib/icon-preset.mjs draws it.
 */
export function renderLibrary(root, entries, { anchor, difference } = TODAY, icons = {}) {
  const vocabulary = readVocabulary(root);
  const collections = loadCanonical(root);
  const made = entries.filter(({ look }) => look);
  const errors = made.flatMap((entry) => lookErrors(entry, vocabulary));
  if (errors.length) throw new Error(errors.join("\n"));

  const base = readBase(collections);
  const { system } = loadDensity(root, entries);
  const measure = (collection, name) => collections.find((item) => item.name === collection).tokens.get(name).values.get("default");
  measure.nameOf = (collection, value) => [...collections.find((item) => item.name === collection).tokens]
    .find(([, { values }]) => values.get("default") === value)?.[0];

  const { color, ...palettes } = colorCollections(collections);
  const { component, size, density, scale } = sizeCollections(base, system, { anchor, difference });
  return {
    format: "stylos-figma-library",
    settings: { anchor, difference },
    font: measure("font", "family/normal"),
    // In the order in which a designer sees them.
    collections: {
      color, component, size, density,
      radius: plainCollection(collections, "radius", () => SCOPES.radius),
      border: plainCollection(collections, "border", () => SCOPES.border),
      font: plainCollection(collections, "font", (name) => SCOPES[`font/${name.split("/")[0]}`], (name) => `font/${name.split("/")[0]}` in SCOPES),
      ...palettes, scale,
    },
    shadows: shadows(collections.find(({ name }) => name === "effect")),
    icons,
    sets: made.flatMap((entry) => DRAWN_AS[entry.look.made_as](entry, { family: (entry.family ?? entry.id).toLowerCase(), measure })),
  };
}
