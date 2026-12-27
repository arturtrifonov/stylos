// Figma variable collections and their optional CSS code syntax.
import { property } from "./css-values.mjs";
import { sizeLayout } from "./size-layout.mjs";

/** Which fields in Figma offer a size. */
export const SIZE_SCOPES = { height: ["WIDTH_HEIGHT"], text: ["FONT_SIZE", "LINE_HEIGHT"], space: ["GAP"], radius: ["CORNER_RADIUS"] };

export { optical as OVERHANG, overhang } from "../../packages/engine/src/geometry.mts";

const code = (name) => `var(${property(name)})`;

/** The four levels of sizes (tokens/_density.yaml), each pointing only to the one before it. */
export function sizeLevels({ sizes, byDensity, rows, bindings }) {
  const { densities, sizeModes, links } = sizeLayout({ sizes, byDensity, rows });
  const at = densities.map(name => byDensity[name]);
  const numbers = new Set();
  const number = (value) => {
    numbers.add(value);
    return `scale:px ${value}`;
  };

  const density = {};
  const size = {};
  /** A row that has its own number in each size and density, so it needs a step for each size. */
  const measured = (name, values, more) => {
    sizes.forEach((one, i) => { density[`${name}/${one}`] = { values: values.map((list) => list[i]), scopes: [] }; });
    size[name] = { values: sizeModes.map((one) => `density:${name}/${one}`), ...more };
  };

  for (const step of Object.keys(at[0].spaces)) {
    density[`space/${step}`] = { values: at.map(({ spaces }) => number(spaces[step])), scopes: SIZE_SCOPES.space };
  }
  for (const [name, targets] of links) {
    const { kind, about } = rows[name];
    const more = { scopes: kind === "radius" && rows[name].offset ? [] : SIZE_SCOPES[kind], code: code(name), about };
    if (kind === "space") {
      size[name] = { values: targets.map(target => `density:${target}`), ...more };
      continue;
    }
    const values = at.map(({ rows }) => rows[name]);
    measured(name, values.map((list) => list.map(number)), more);
    if (at[0].places[name]) {
      measured(`${name} place`, at.map(({ places }) => places[name]), {
        scopes: [], about: "For the drawing only: the place of an icon in its row. It is narrower than the icon, because the drawing has empty sides",
      });
    }
    if (at[0].insets[name]) {
      measured(`${name} inset`, at.map(({ insets }) => insets[name]), {
        scopes: [], about: "For the drawing only: the space above and below a text that stands level with an icon",
      });
    }
  }

  const component = {};
  for (const [id, properties] of Object.entries(bindings)) for (const [name, target] of Object.entries(properties)) {
    const [, group, rest] = /^(space|radius)\/(.+)$/.exec(target) ?? [];
    component[`${id}/${name}`] = {
      values: [group === "space" ? `density:${target}` : group ? `radius:${rest}` : `size:${target}`],
      scopes: SIZE_SCOPES[group ?? rows[target].kind],
      // A step has no name in CSS, because no row of a size stands for it.
      ...(group === "space" ? {} : { code: code(target) }),
    };
    if (name === "icon" || name === "icon secondary") component[`${id}/${name} place`] = { values: [`size:${target} place`], scopes: [] };
    if (name === "text" && properties["line gap"]) component[`${id}/text inset`] = { values: [`size:${target} inset`], scopes: [] };
  }

  const scale = Object.fromEntries([...numbers].sort((a, b) => a - b).map((value) => [`px ${value}`, { values: [value], scopes: [] }]));
  return {
    component: { modes: ["default"], variables: component },
    size: { modes: sizeModes, variables: size },
    density: { modes: densities, variables: density },
    scale: { modes: ["default"], hidden: true, variables: scale },
  };
}
