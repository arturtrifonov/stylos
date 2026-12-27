import type { ResolvedSystem } from "./index.mts";

/** Inspect a draft without serialising CSS or constructing a design library. */
export function previewOf(system: ResolvedSystem) {
  const { geometry, setting, semantics, colors, foundations, effects } = system;
  const heights = Object.fromEntries(setting.densities.map(mode => [
    mode, Object.fromEntries(geometry.sizes.map((size, index) =>
      [size, geometry.byDensity[mode].rows["object/height"][index]])),
  ]));
  return { heights, corners: system.corners, families: system.families, geometry, palette: colors.palette, semantics, foundations, effects };
}
