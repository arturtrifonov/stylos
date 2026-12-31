import { isDeepStrictEqual } from "node:util";

/** The settings as a person reads them. */
const spoken = ({ anchor, sizeStep, spacing = 0, sizes, iconScale, densities, tones }) => ({
  sizes: sizes?.join(", ") ?? "all",
  "spacing shift": spacing, "icon scale": iconScale === undefined ? "release" : `${iconScale} %`,
  "height of a medium object": `${anchor} px`, "size step": sizeStep, densities: densities.join(", "),
  ...Object.fromEntries(Object.entries(tones).map(([name, hue]) =>
    [name, typeof hue === "string" ? hue : `light ${hue.light}, dark ${hue.dark}`])),
});

/** What differs between two revisions, line by line. */
function changes(before, after) {
  const [was, is] = [spoken(before), spoken(after)];
  return Object.keys(is).filter((name) => was[name] !== is[name]).map((name) => `${name}: ${was[name]} → ${is[name]}`);
}

export function compare(before, next) {
  const simple = ({ scale, density, colors }) => ({ ...scale, densities: density.available, tones: colors.tones });
  const result = changes(simple(before.configuration), simple(next.configuration));
  const oldCorners = before.configuration.corners ?? {};
  const newCorners = next.configuration.corners ?? {};
  for (const [key, fallback] of [["scale", 6], ["round", false]]) {
    const was = oldCorners[key] ?? fallback;
    const now = newCorners[key] ?? fallback;
    if (!isDeepStrictEqual(was, now)) result.push(`corners.${key}: ${was} → ${now}`);
  }
  const left = before.configuration.families ?? {};
  const right = next.configuration.families ?? {};
  for (const id of Object.keys({ ...left, ...right })) {
    for (const key of ["corners", "shadow"]) {
      const was = left[id]?.[key] ?? "inherit";
      const now = right[id]?.[key] ?? "inherit";
      if (was !== now) result.push(`${id} ${key}: ${was} → ${now}`);
    }
  }
  for (const [part, data] of Object.entries(next.configuration.colors)) {
    if (part === "tones") continue;
    const prior = before.configuration.colors[part] ?? {};
    const keys = new Set([...Object.keys(prior), ...Object.keys(data)]);
    const count = [...keys].filter(key => !isDeepStrictEqual(prior[key], data[key])).length;
    if (count) result.push(`${part}: ${count} changed`);
  }
  return result;
}
