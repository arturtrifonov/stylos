// Compile the real release into a small, portable playground fixture. This is
// independent of the installed generator and never rewrites a published lock.
import { fileURLToPath } from "node:url";
import { loadRegistry } from "../lib/registry.mjs";
import { loadCanonical } from "../lib/tokens.mjs";
import { allSettings, geometryDefinition, loadDensity, readBase } from "../lib/version.mjs";
import { resolveGeometry } from "../../packages/engine/src/geometry.mts";
import { renderSizes } from "../lib/size-css.mjs";
import { property } from "../lib/css-values.mjs";
import { bindings, resolveMatrix } from "./matrix.mjs";

export function geometryLab(root = fileURLToPath(new URL("../../", import.meta.url))) {
  const base = readBase(loadCanonical(root));
  const density = loadDensity(root, loadRegistry(root));
  const { system } = density;
  const geometry = geometryDefinition(base, system);
  const { sizes, shifts, space, rows } = geometry;
  const densities = Object.keys(shifts);
  const settings = {};
  for (const { anchor, difference } of allSettings(density)) {
    const { byDensity, scale } = resolveGeometry(geometry, { anchor, difference }, densities);
    const legacy = {};
    for (const mode of densities) {
      const current = byDensity[mode].rows;
      sizes.forEach((size, i) => {
        const step = i - sizes.indexOf("medium") + shifts[mode];
        legacy[step] = { side: current["object/padding/300"][i], item: current["object/padding/700"][i] };
      });
    }
    settings[anchor + "/" + difference] = { legacy, spaces: scale };
  }
  const runs = Object.fromEntries(Object.entries(rows).filter(([, row]) => row.kind === "space")
    .map(([name, row]) => [name, row.steps]));
  for (const properties of Object.values(geometry.components)) {
    for (const target of Object.values(properties)) if (target.startsWith("space/")) runs[target] = Number(target.slice(6));
  }
  const release = {
    geometry, runs, releaseSpaceMax: space.allowed.at(-1), sizes, densities, shifts,
    anchors: density.anchor.candidates, differences: density.difference.candidates,
    steps: space.names, border: base.measure("border", "width/normal"), settings,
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
  const rows = Object.fromEntries(Object.keys(size).map(name => [name, { kind: "height" }]));
  const byDensity = Object.fromEntries(modes.map(mode => [mode, {
    spaces: {}, rows: Object.fromEntries(Object.keys(rows).map(role => [role, sizes.map(name => data[mode][name][role])])),
  }]));
  return { collections, css: renderSizes({ rows, sizes, byDensity }, choices) };
}
