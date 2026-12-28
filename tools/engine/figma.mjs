import { prepareFigma, renderFigma } from "../lib/figma-library.mjs";
import { loadRegistry } from "../lib/registry.mjs";
import { compare } from "./scenarios.mjs";

export function figmaCheck(root) {
  const prepared = prepareFigma(root, loadRegistry(root));
  return (name, system) => {
    const { collections, shadows, sets } = renderFigma(system, prepared);
    const { color, size, density, scale } = collections;
    const check = (key, expected, actual) => compare(expected, actual, `Figma/${name}/${key}`);
    check("modes", ["light", "dark"], color.modes);
    for (const [i, mode] of color.modes.entries()) {
      for (const [path, pair] of Object.entries(system.colors.palette)) {
        check(mode + "/" + path, pair[mode], collections["palette." + mode].variables[path]?.values[0]);
      }
      for (const [path, pair] of Object.entries(system.semantics.roles)) {
        const { value, alpha, ref } = pair[mode];
        const expected = alpha === 1 ? `palette.${mode}:${ref.slice(8)}` : `${value}@${alpha}`;
        check(mode + "/" + path, expected, color.variables[path]?.values[i]);
      }
      const focus = system.semantics.focus[mode];
      check(mode + "/focus", `${focus.value}@${focus.alpha}`, color.variables["focus/primary"].values[i]);
    }
    for (const [key, token] of Object.entries(system.foundations.radius)) {
      check("radius/" + key, token.value, collections.radius.variables[key]?.values[0]);
    }
    check("densities", [...system.setting.densities].sort(), [...density.modes].sort());
    check("sizes", [...system.geometry.sizes].sort(), [...size.modes].sort());
    check("default density", "regular", density.modes[0]);
    check("default size", "medium", size.modes[0]);
    for (const set of sets) if (set.axes.size) {
      check(set.name + "/sizes", system.geometry.sizes, set.axes.size);
      check(set.name + "/default", true, set.axes.size.includes(set.start.size));
    }
    for (const [family, bindings] of Object.entries(system.geometry.bindings)) {
      for (const [property, target] of Object.entries(bindings)) {
        const key = family + "/" + property;
        const reference = target.startsWith("space/") ? "density:" + target
          : target.startsWith("radius/") ? target.replace("radius/", "radius:") : "size:" + target;
        check(key, reference, collections.component.variables[key]?.values[0]);
      }
    }
    for (const [d, mode] of density.modes.entries()) for (const [s, label] of size.modes.entries()) {
      const index = system.geometry.sizes.indexOf(label);
      for (const [row, values] of Object.entries(system.geometry.byDensity[mode].rows)) {
        const rule = system.geometry.rows[row];
        const step = rule.kind === "space" ? "space/" + rule.steps[index] : row + "/" + label;
        const key = `${mode}/${label}/${row}`;
        check(key + "/step", "density:" + step, size.variables[row]?.values[s]);
        const px = "px " + values[index];
        check(key + "/scale", "scale:" + px, density.variables[step]?.values[d]);
        check(key, values[index], scale.variables[px]?.values[0]);
      }
    }
    for (const { level, layers } of system.effects.elevations) {
      check("elevation/" + level, layers.map(({ color, y, blur, spread }) =>
        ({ color: color.ref.replace("color/", "color:"), y, blur, spread })), shadows["elevation/" + level]);
    }
  };
}
