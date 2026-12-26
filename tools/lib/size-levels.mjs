// The sizes of a product as plain data: what a component names, the rows of a size, the steps
// of a density and the numbers. The styles (size-css.mjs) and the Figma library
// (figma-library.mjs) are made from the same data, so a size is the same in both.

import { property } from "../build-css.mjs";
import { ALWAYS, SIZES, buildLadder, runOf, sizeRows, spacesOf } from "./version.mjs";

/** The first mode is the one that a component of a designer gets without a choice. */
const SIZE_MODES = ["medium", ...SIZES.filter((size) => size !== "medium")];
/** Which fields in Figma offer a size. */
export const SIZE_SCOPES = { height: ["WIDTH_HEIGHT"], text: ["FONT_SIZE", "LINE_HEIGHT"], space: ["GAP"], radius: ["CORNER_RADIUS"] };

/**
 * The drawing of an icon is narrower than its square, so an icon at the edge moves out by
 * a part of its size. The least is in pixels, and the result is whole.
 */
export const OVERHANG = { part: 10, least: 2 };
export const overhang = (icon) => Math.max(OVERHANG.least, Math.round(icon / OVERHANG.part));

const code = (name) => `var(${property(name)})`;

/** The four levels of sizes (tokens/_density.yaml), each pointing only to the one before it. */
export function sizeLevels(base, system, { anchor, difference, densities: chosen }) {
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
    density[`space/${step}`] = { values: at.map(({ spaces }) => number(spaces.get(step))), scopes: SIZE_SCOPES.space };
  }
  // Rows of one group stand together: object, then element, and so on. Figma keeps the
  // order in which variables are made and gives no way to change it.
  const names = ["height", "space", "text"].flatMap((kind) => [...system.size[kind].keys()]);
  const groups = [...new Set(names.map((name) => name.split("/")[0]))];
  for (const name of groups.flatMap((group) => names.filter((row) => row.split("/")[0] === group))) {
    const kind = kinds.get(name);
    const more = { scopes: SIZE_SCOPES[kind], code: code(name), about: system.about.get(name) };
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
      scopes: SIZE_SCOPES[group ?? kinds.get(target)],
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
