// The same pure resolver runs in the playground and Node. All choices belong to
// the project. Bindings and offsets are fixed by the release.
export const shifts = [-1, 0, 1];
export const levels = ["object/height", "element/height", "primitive/height", "dot/height"];
export const bindings = {
  button: { height: "object/height", padding: "padding/wide", gap: "inside/icon", text: "object/text/1100" },
  input: { height: "object/height", padding: "padding/regular", gap: "inside/icon", text: "object/text/1000" },
  select: { height: "object/height", padding: "padding/regular", gap: "inside/icon", text: "object/text/1000" },
  table: { padding: "padding/column" },
  tag: { height: "element/height", padding: "padding/element", text: "element/text" },
  badge: { height: "primitive/height", padding: "padding/primitive" },
  panel: { padding: "panel/inside", gap: "between/block" },
  item: { padding: "row/inline", block: "row/block", gap: "inside/icon", text: "object/text/1000" },
  actions: { gap: "between/inline" },
};

// Step IDs name positions in the release, never amounts chosen by the user.
// Each tuple gives the origin, the family to move and optional size behaviour.
export const runs = {
  "padding/tight": [800, "padding"],
  "padding/regular": [1000, "padding"],
  "padding/wide": [1600, "padding"],
  "padding/element": [800, "padding"],
  "padding/primitive": [400, "padding"],
  "padding/column": [800, "padding", "densityOnly"],
  "inside/icon": [500, "padding"],
  "panel/edge": [300, "padding"],
  "row/block": [500, "padding"],
  "between/inline": [800, "gap"],
  "between/block": [300, "gap"],
};

export function resolveMatrix(release, choices) {
  const keys = ["anchor", "difference", "densities", "sizes", "padding", "gap"];
  if (!choices || typeof choices !== "object" || Array.isArray(choices)) throw new Error("Missing geometry settings");
  for (const key of Object.keys(choices)) if (!keys.includes(key)) throw new Error(`Unknown geometry option: ${key}`);
  const { anchor, difference, densities = release.densities, sizes = release.sizes, padding = 0, gap = 0 } = choices;
  if (!release.anchors.includes(anchor) || !release.differences.includes(difference)) throw new Error("Unsupported scale");
  if (!shifts.includes(padding) || !shifts.includes(gap)) throw new Error("Unsupported matrix shift");
  if (!Array.isArray(densities) || !densities.includes("regular") || new Set(densities).size !== densities.length ||
      densities.some(d => !release.densities.includes(d))) throw new Error("Invalid densities");
  // Select a window after solving the full ladder, without recentering it.
  const first = Array.isArray(sizes) ? release.sizes.indexOf(sizes[0]) : -1;
  if (first < 0 || !sizes.includes("medium") || sizes.some((s, i) => s !== release.sizes[first + i])) {
    throw new Error("Choose consecutive sizes including medium");
  }
  const shiftsByFamily = { padding, gap };
  const { dimensions, spaces } = release.settings[anchor + "/" + difference];
  const result = {};
  for (const mode of release.densities) {
    if (!densities.includes(mode)) continue;
    const density = release.shifts[mode];
    result[mode] = {};
    for (const size of sizes) {
      const offset = release.sizes.indexOf(size) - release.sizes.indexOf("medium");
      const step = offset + density;
      const values = { ...dimensions[step] };
      for (const [role, [origin, family, rule]] of Object.entries(runs)) {
        const start = release.steps.indexOf(origin);
        const index = start + (rule === "densityOnly" ? density : step) + shiftsByFamily[family];
        // The smallest space has no predecessor. The upper end must be provisioned.
        const value = spaces[Math.max(0, index)];
        if (start < 0 || !Number.isFinite(value)) throw new Error("Missing spacing step for " + role);
        values[role] = value;
      }
      // A compound control has one content guide, measured from its outer edge.
      values["panel/inside"] = values["panel/edge"] - release.border;
      values["row/inline"] = values["padding/regular"] - values["panel/edge"];
      values["row/height"] = values["element/height"] + 2 * values["row/block"];
      values["object/air"] = (values["object/height"] - values["element/height"]) / 2;
      values["row/inset"] = (values["element/height"] - values["object/text/1000"]) / 2;
      if (values["row/block"] > values["row/inline"] || values["row/inset"] < 0 || values["panel/inside"] < 0 ||
          values["between/block"] > values["between/inline"] || values["row/inline"] < values["icon/overhang"]) {
        throw new Error(`Inconsistent geometry at ${mode}/${size}`);
      }
      result[mode][size] = values;
    }
  }
  return result;
}
