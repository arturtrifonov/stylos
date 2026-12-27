// Step 2.3 experiment. Try a JSON profile against a release without changing the
// published lock format, token sources or the generated package.
import { fileURLToPath } from "node:url";
import { loadRegistry } from "../lib/registry.mjs";
import { loadCanonical } from "../lib/tokens.mjs";
import { buildLadder, componentRows, loadDensity, readBase, runOf, SIZES, sizeRows, spacesOf } from "../lib/version.mjs";
import { overhang, sizeLevels } from "../lib/size-levels.mjs";
import { renderSizes } from "../lib/size-css.mjs";

// A role names a use. A number names a step. Equal defaults do not imply a link.
// Nested parts sharing the same height move as a group.
const proportions = {
  element: ["object/icon", "element/height"],
  primitive: ["object/icon secondary", "element/icon", "primitive/height"],
  actionText: ["object/text/1100"],
  controlText: ["object/text/1000"],
  supportingText: ["object/text/800"],
};

// Give each use a row even when it inherits the same run as a neighbour.
// Keep existing shared gaps available to layout consumers as well.
const roles = {
  actionInline: ["button", "padding"],
  fieldInline: ["input", "padding"],
  itemInline: ["dropdown item", "padding"],
  itemBlock: ["dropdown item", "padding block"],
  panelInline: ["dropdown", "padding"],
  panelStart: ["dropdown", "padding start"],
  panelEnd: ["dropdown", "padding end"],
  betweenItems: ["dropdown", "gap"],
  betweenActions: ["dropdown", "band gap"],
  labelToField: ["input", "label gap"],
  iconToText: ["dropdown item", "gap"],
  textLines: ["dropdown item", "line gap"],
};
const shared = new Set(["labelToField", "iconToText", "textLines"]);

function entries(value, keys, where) {
  if (value === undefined) return [];
  if (!value || typeof value !== "object" || Array.isArray(value)) throw new Error(`Invalid ${where}`);
  for (const key of Object.keys(value)) if (!keys.includes(key)) throw new Error(`Unknown ${where}.${key}`);
  return Object.entries(value);
}

/** Sparse choices. Removing a key restores inheritance. No pixels derived from a profile are saved. */
function compile(source, profile) {
  entries(profile, ["proportions", "spacing"], "profile");
  entries(profile.spacing, ["steps", "roles"], "spacing");
  const system = structuredClone(source);
  const { size, component, spaces } = system;
  for (const [key, ratio] of entries(profile.proportions, Object.keys(proportions), "proportions")) {
    if (!Number.isFinite(ratio) || ratio <= 0 || ratio > 1) throw new Error(`Invalid proportion ${key}`);
    for (const row of proportions[key]) (size.height.has(row) ? size.height : size.text).set(row, ratio);
  }
  system.element = size.height.get("object/icon");
  system.text = size.text.get("object/text/1100");

  for (const [key, value] of entries(profile.spacing?.steps, [...spaces.keys()].map(String), "steps")) {
    if (!system.line.includes(value)) throw new Error(`Unsupported value for space/${key}`);
    spaces.set(Number(key), value);
  }
  let previous = 0;
  for (const [step, value] of spaces) {
    if (value <= previous) throw new Error(`Spacing scale reverses or repeats at ${step}`);
    previous = value;
  }
  // The current list recipe reuses panel padding for its gap. The proposed
  // component data has two bindings so an adapter can use them independently.
  const list = component.get("dropdown");
  list.set("gap", list.get("padding"));
  list.set("padding start", list.get("padding"));
  entries(profile.spacing?.roles, Object.keys(roles), "roles");
  for (const [key, [id, field]] of Object.entries(roles)) {
    const properties = component.get(id);
    const original = properties.get(field);
    const inherited = source.size.space.get(original);
    const target = shared.has(key) ? original : `spacing/${key.replace(/[A-Z]/g, c => " " + c.toLowerCase())}`;
    const choice = Object.hasOwn(profile.spacing?.roles ?? {}, key) ? profile.spacing.roles[key] : inherited;
    const run = runOf(spaces, choice);
    if ((!Array.isArray(choice) && !spaces.has(choice)) || run.length !== SIZES.length ||
        Array.from(run).some((step, i) => !spaces.has(step) || (i && step < run[i - 1]))) {
      throw new Error(`Invalid size run for ${key}`);
    }
    size.space.set(target, [...run]);
    properties.set(field, target);
    if (original !== target) system.about.set(target, `${id} / ${field}`);
  }
  return system;
}

export function geometryLab(root = fileURLToPath(new URL("../../", import.meta.url))) {
  const base = readBase(loadCanonical(root));
  const density = loadDensity(root, loadRegistry(root));
  const modes = [...density.system.densities.keys()];
  function resolve({ anchor, difference, densities = modes }, profile = {}) {
    if (!density.anchor.candidates.includes(anchor) || !density.difference.candidates.includes(difference) ||
        !Array.isArray(densities) || !densities.includes("regular") || densities.some(d => !modes.includes(d)) ||
        new Set(densities).size !== densities.length) throw new Error("Unsupported scale or density");
    const system = compile(density.system, profile);
    const ladder = buildLadder(base, { system, anchor, difference });
    const findings = [];
    const data = {};
    for (const mode of densities) {
      const shift = system.densities.get(mode);
      const input = { ladder, anchor, shift };
      const steps = spacesOf(system, input);
      for (const [key, value] of steps) if (!Number.isFinite(value)) throw new Error(`Missing space/${key} in ${mode}`);
      const rows = sizeRows(base, system, input);
      const parts = componentRows(base, system, input);
      data[mode] = Object.fromEntries(SIZES.map((size, i) => {
        const values = Object.fromEntries([...parts].map(([key, part]) => [key, part.values[i]]));
        const get = name => values[name];
        const issue = (at, reason, value) => findings.push({ mode, size, at, reason, value });
        const inset = (get("dropdown item/icon") - get("dropdown item/text")) / 2;
        if (inset < 0) issue("dropdown item", "negative text inset", inset);
        for (const component of ["button", "dropdown item"]) {
          const left = get(component + "/padding") - overhang(get(component + "/icon"));
          if (left < 0) issue(component, "negative optical padding", left);
        }
        for (const [outer, inner] of [["object", "element"], ["element", "primitive"]]) {
          const air = (rows.get(outer + "/height")[i] - rows.get(inner + "/height")[i]) / 2;
          if (air <= 0) issue(inner, "no room inside parent", air);
        }
        for (const id of ["button", "input"]) {
          const free = get(id + "/height") - get(id + "/text");
          if (free < 0) issue(id, "text exceeds height", -free);
        }
        return [size, { ...values, "dropdown item/text inset": inset }];
      }));
    }
    // Exercise the existing offline CSS writer and the variable model used by Figma.
    const setting = { anchor, difference, densities };
    const collections = sizeLevels(base, system, setting);
    return { data, findings, collections, css: renderSizes(collections, setting) };
  }
  return { resolve, density, base };
}
