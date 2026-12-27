// The same resolver runs in the playground and Node. A component selects a
// size row, an explicit sequence or a direct step. All use one spacing offset.
import { spaceAt } from "../../packages/engine/src/spacing.mts";

export const shifts = [-1, 0, 1];
export const levels = ["object/height", "element/height", "primitive/height", "dot/height"];
export const iconRatios = [0.50, 0.55, 0.60];

export const bindings = {
  button: { height: "object/height", padding: "object/padding/1600", gap: "gap/icon and text", text: "object/text/1100", icon: "object/icon" },
  input: { height: "object/height", padding: "object/padding/1000", gap: "gap/icon and text", text: "object/text/1000", icon: "object/icon" },
  select: { height: "object/height", padding: "object/padding/1000", gap: "gap/icon and text", text: "object/text/1000", icon: "object/icon" },
  table: { padding: "space/800" },
  tag: { height: "element/height", padding: "object/padding/800", text: "element/text", icon: "element/icon" },
  badge: { height: "primitive/height", padding: "example/400" },
  panel: { padding: "panel/inside", gap: "object/padding/300" },
  item: { padding: "row/inline", block: "gap/icon and text", gap: "gap/icon and text", text: "object/text/1000", icon: "object/icon" },
  actions: { gap: "gap/components" },
};

function iconSize(allowed, extent, ratio) {
  const target = Number((extent * ratio).toFixed(6));
  return allowed.reduce((best, n) => Math.abs(n - target) <= Math.abs(best - target) ? n : best);
}

export function resolveMatrix(release, choices) {
  const keys = ["anchor", "difference", "densities", "sizes", "spacing", "iconRatio"];
  if (!choices || typeof choices !== "object" || Array.isArray(choices)) throw new Error("Missing geometry settings");
  for (const key of Object.keys(choices)) if (!keys.includes(key)) throw new Error(`Unknown geometry option: ${key}`);
  const { anchor, difference, densities = release.densities, sizes = release.sizes, spacing = 0, iconRatio = null } = choices;
  if (!release.anchors.includes(anchor) || !release.differences.includes(difference)) throw new Error("Unsupported scale");
  if (!shifts.includes(spacing)) throw new Error("Unsupported spacing shift");
  if (iconRatio !== null && !iconRatios.includes(iconRatio)) throw new Error("Unsupported icon proportion");
  if (!Array.isArray(densities) || !densities.includes("regular") || new Set(densities).size !== densities.length ||
      densities.some(d => !release.densities.includes(d))) throw new Error("Invalid densities");
  const first = Array.isArray(sizes) ? release.sizes.indexOf(sizes[0]) : -1;
  if (first < 0 || !sizes.includes("medium") || sizes.some((s, i) => s !== release.sizes[first + i])) {
    throw new Error("Choose consecutive sizes including medium");
  }
  const { dimensions, spaces } = release.settings[anchor + "/" + difference];
  const result = {};
  for (const mode of release.densities) {
    if (!densities.includes(mode)) continue;
    const density = release.shifts[mode];
    result[mode] = {};
    for (const size of sizes) {
      const index = release.sizes.indexOf(size);
      const step = index - release.sizes.indexOf("medium") + density;
      const values = { ...dimensions[step] };
      for (const [role, run] of Object.entries(release.runs)) {
        const name = Array.isArray(run) ? run[index] : run;
        const value = spaceAt(spaces, release.steps.indexOf(name), density, spacing);
        if (!Number.isFinite(value)) throw new Error("Missing spacing step for " + role);
        values[role] = value;
      }
      if (iconRatio !== null) {
        for (const level of ["object", "element", "primitive"]) {
          values[level + "/icon"] = iconSize(release.even, values[level + "/height"], iconRatio);
        }
      }
      // A compound control has one content guide, measured from its outer edge.
      const icon = values["object/icon"];
      values["icon/overhang"] = Math.max(release.optical.least, Math.round(icon / release.optical.part));
      values["panel/edge"] = values["object/padding/300"];
      values["panel/inside"] = values["panel/edge"] - release.border;
      values["row/inline"] = values["object/padding/1000"] - values["panel/edge"];
      values["row/block"] = values["gap/icon and text"];
      values["row/height"] = icon + 2 * values["row/block"];
      values["object/air"] = (values["object/height"] - icon) / 2;
      values["row/inset"] = (icon - values["object/text/1000"]) / 2;
      if (values["row/block"] > values["row/inline"] || values["row/inset"] < 0 || values["panel/inside"] < 0 ||
          values["row/inline"] < values["icon/overhang"]) throw new Error(`Inconsistent geometry at ${mode}/${size}`);
      result[mode][size] = values;
    }
  }
  return result;
}
