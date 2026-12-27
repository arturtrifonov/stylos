// Compile the real release into a small, portable playground fixture. This is
// independent of the installed generator and never rewrites a published lock.
import { fileURLToPath } from "node:url";
import { loadRegistry } from "../lib/registry.mjs";
import { loadCanonical } from "../lib/tokens.mjs";
import { allSettings, buildLadder, loadDensity, readBase, SIZES, sizeRows, spacesOf } from "../lib/version.mjs";
import { overhang } from "../lib/size-levels.mjs";
import { renderSizes } from "../lib/size-css.mjs";
import { property } from "../build-css.mjs";
import { bindings, levels, resolveMatrix } from "./matrix.mjs";

export function geometryLab(root = fileURLToPath(new URL("../../", import.meta.url))) {
  const base = readBase(loadCanonical(root));
  const density = loadDensity(root, loadRegistry(root));
  const { system } = density;
  const settings = {};
  for (const { anchor, difference } of allSettings(density)) {
    const ladder = buildLadder(base, { system, anchor, difference });
    const dimensions = {};
    const legacy = {};
    for (const shift of system.densities.values()) {
      const rows = sizeRows(base, system, { ladder, anchor, shift });
      SIZES.forEach((size, i) => {
        const step = i - SIZES.indexOf("medium") + shift;
        const names = [...levels, ...system.size.text.keys()];
        dimensions[step] = Object.fromEntries(names.map(name => [name, rows.get(name)[i]]));
        dimensions[step]["icon/overhang"] = overhang(rows.get("object/icon")[i]);
        legacy[step] = { side: rows.get("object/padding/300")[i], item: rows.get("object/padding/700")[i] };
      });
    }
    const spaces = [...spacesOf(system, { anchor }).values()];
    spaces.push([...spacesOf(system, { anchor, shift: 1 }).values()].at(-1));
    settings[anchor + "/" + difference] = { dimensions, legacy, spaces };
  }
  const release = {
    sizes: SIZES, densities: [...system.densities.keys()], shifts: Object.fromEntries(system.densities),
    anchors: density.anchor.candidates, differences: density.difference.candidates,
    steps: [...system.spaces.keys()], border: base.measure("border", "width/normal"), settings,
  };
  return { release, resolve: choices => resolveMatrix(release, choices) };
}

// Project only selected sizes and densities. No project-level controls become
// modes. Preserve shared references even when unrelated values happen to agree.
export function projectVariables(data, choices) {
  const modes = ["regular", ...Object.keys(data).filter(name => name !== "regular")];
  const sizes = ["medium", ...Object.keys(data.regular).filter(name => name !== "medium")];
  const component = {}, size = {}, density = {}, scale = {};
  for (const [id, fields] of Object.entries(bindings)) {
    for (const [key, role] of Object.entries(fields)) {
      component[id + "/" + key] = { values: ["size:" + role] };
    }
  }
  for (const role of Object.keys(data.regular.medium)) {
    const refs = sizes.map(name => {
      const step = role + "/" + name;
      density[step] = { values: modes.map(mode => {
        const value = data[mode][name][role];
        scale["px " + value] = { values: [value] };
        return "scale:px " + value;
      }) };
      return "density:" + step;
    });
    size[role] = { values: refs, code: "var(" + property(role) + ")" };
  }
  const collections = {
    component: { modes: ["default"], variables: component },
    size: { modes: sizes, variables: size },
    density: { modes, variables: density },
    scale: { modes: ["default"], variables: scale },
  };
  return { collections, css: renderSizes(collections, choices) };
}
