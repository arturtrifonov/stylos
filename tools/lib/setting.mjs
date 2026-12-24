// What a product chooses, and the tokens that follow from it. The sizes are worked out in
// version.mjs from the anchor and the difference. The main colour is a hue of the palette.
// It becomes a draft in the format of Colors, so the reader of those drafts checks it.

import { loadEffectStyles } from "./effect-styles.mjs";
import { buildColorsSnapshot } from "../build-colors-data.mjs";
import { MODES, assignRole, createDraft, exportChanges, noAssignments, rampPaths } from "./color-changes/model.mjs";
import { prepareColorDraft } from "./color-draft.mjs";
import { DENSITY_FILE, loadDensity } from "./version.mjs";

/** The setting that Stylos has today. Which one a new product starts with is not decided. */
export const TODAY = { anchor: 40, difference: 0.2, main: "indigo" };

/** The tone that a product recolours. The other tones say what a thing means, so they keep their hues. */
const TONE = "primary";

const refOf = ({ ref }, mode) => ref[mode] ?? ref.default;
const hueOf = (ref) => ref.split("/")[1];

/** The hues that can be the main colour: every one with numbered steps, so not black and white. */
export const mainHues = ({ palette, specialScale }) =>
  [...new Set(Object.keys(palette).map((name) => name.split("/")[0]))].filter((hue) => !specialScale.exclude.includes(hue));

/** The hue that the main tone has now. */
export const mainHue = ({ roles }) => hueOf(refOf(roles.find(({ path }) => path === `border/${TONE}`), MODES[0]));

/** A draft in the format of Colors, where every role of the main tone has another hue and the same step. */
export function mainDraft(snapshot, hue) {
  const from = mainHue(snapshot);
  let assignments = noAssignments();
  for (const role of snapshot.roles.filter(({ path, generated }) => !generated && path.split("/").includes(TONE))) {
    for (const mode of MODES) {
      const ref = refOf(role, mode);
      // A disabled surface is grey in every tone.
      if (hueOf(ref) === from) assignments = assignRole(snapshot, assignments, role.path, mode, ref.replace(`/${from}/`, `/${hue}/`));
    }
  }
  return exportChanges(snapshot, createDraft(snapshot), {}, assignments);
}

const channels = (hex) => [1, 3, 5].map((at) => Number.parseInt(hex.slice(at, at + 2), 16));
const distance = (one, other) => Math.hypot(...channels(one).map((value, i) => value - channels(other)[i]));

/**
 * The shadows at another main hue. The halo of a focused field is recorded as a colour and
 * not as a role, so it takes the step of the old hue that is nearest to it, in the new hue.
 */
function withHalo(styles, { palette }, from, to) {
  if (from === to) return styles;
  const moved = (value, mode) => {
    const [nearest] = rampPaths(palette, from).sort((a, b) => distance(palette[a][mode], value) - distance(palette[b][mode], value));
    return palette[nearest.replace(`${from}/`, `${to}/`)][mode];
  };
  return new Map([...styles].map(([name, style]) => [name, {
    ...style,
    layers: style.layers.map((layer) => (layer.color.ref ? layer : {
      ...layer, color: { ...layer.color, values: new Map([...layer.color.values].map(([mode, value]) => [mode, moved(value, mode)])) },
    })),
  }]));
}

/** Stops at a choice that a product does not have. */
function checkSetting(density, snapshot, setting) {
  const allowed = { anchor: density.anchor.candidates, difference: density.difference.candidates, main: mainHues(snapshot) };
  for (const [name, values] of Object.entries(allowed)) {
    if (!values.includes(setting[name])) throw new Error(`${name} is ${JSON.stringify(setting[name])}. A product may choose ${values.join(", ")}`);
  }
  const extra = Object.keys(setting).filter((name) => !(name in allowed));
  if (extra.length) throw new Error(`A setting has no ${extra.join(", ")}. ${DENSITY_FILE} and the palette hold the rest`);
}

/** The tokens of one product: every collection with its colours, the recorded shadows, and tokens.css. */
export function applySetting(root, choices = {}) {
  const setting = { ...TODAY, ...choices };
  const snapshot = buildColorsSnapshot(root);
  checkSetting(loadDensity(root), snapshot, setting);
  const effectStyles = withHalo(loadEffectStyles(root), snapshot, mainHue(snapshot), setting.main);
  const { collections, css } = prepareColorDraft(root, mainDraft(snapshot, setting.main), { effectStyles });
  return { setting, collections, effectStyles, css };
}
