// The treatment table has no size, content, DOM or Figma axes. A keyboard
// outline can coexist with any enabled row and never replaces its elevation.
import { FOCUS, MADE_AS, colorAt, valuesOf } from "./look.mjs";

export function buttonContract(entry) {
  const { look } = entry;
  const { states, places } = MADE_AS[look.made_as];
  const rows = {};
  const layers = {};
  const focus = { ...FOCUS, states: states.filter(state => state !== "disabled") };
  for (const variant of valuesOf(entry, "variant")) {
    const { layer } = look.colors[variant];
    layers[variant] = layer;
    for (const tone of valuesOf(entry, "tone")) for (const state of states) {
      const at = { variant, tone, state };
      rows[`${variant}/${tone}/${state}`] = {
        colors: Object.fromEntries(places.map(place => [place, colorAt(look, place, at)])),
        shadow: layer && state !== "disabled" ? `elevation/${layer}` : null,
      };
    }
  }
  return { layers, rows, focus, borderWidth: "border/width/normal" };
}
