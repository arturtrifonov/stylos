// What a product chooses, and the tokens that follow from it. The sizes are worked out in
// version.mjs from the anchor and the difference. The colour of a tone is a hue of the palette.
// The choice becomes a draft in the format of Colors, so the reader of those drafts checks it.

import { loadEffectStyles } from "./effect-styles.mjs";
import { buildColorsSnapshot } from "../build-colors-data.mjs";
import {
  MODES, assignRole, createDraft, exportChanges, importAssignments, importChanges, noAssignments, rampPaths, withDraftRoles,
} from "./color-changes/model.mjs";
import { prepareColorDraft } from "./color-draft.mjs";
import { DENSITY_FILE, loadDensity } from "./version.mjs";

/** The setting that Stylos has today. Which one a new product starts with is not decided. */
export const TODAY = {
  anchor: 40, difference: 0.2,
  primary: "indigo", info: "blue", success: "green", warning: "amber", danger: "red",
};

/** The tones that a product colours. `base` is not one of them: it is the grey of text, borders and pages. */
export const TONES = ["primary", "info", "success", "warning", "danger"];

const refOf = ({ ref }, mode) => ref[mode] ?? ref.default;
const hueOf = (ref) => ref.split("/")[1];

/** The hues that a tone can have: every one with numbered steps, so not black and white. */
export const huesOf = ({ specialScale }, palette) =>
  [...new Set(Object.keys(palette).map((name) => name.split("/")[0]))].filter((hue) => !specialScale.exclude.includes(hue));

/** The hue that a tone has in Stylos. */
export const toneHue = ({ roles }, tone) => hueOf(refOf(roles.find(({ path }) => path === `border/${tone}`), MODES[0]));

/**
 * A draft in the format of Colors, where every role of a tone has the chosen hue and the same
 * step. It starts from the palette that a person changed in Colors, when there is one. A role
 * that the person gave another hue there keeps it.
 */
export function toneDraft(snapshot, tones, colors) {
  const palette = colors ? importChanges(snapshot, colors) : createDraft(snapshot);
  let assignments = colors ? importAssignments(snapshot, colors, palette) : noAssignments();
  const { roles } = withDraftRoles(snapshot, palette, assignments);
  for (const [tone, hue] of Object.entries(tones)) {
    const from = toneHue(snapshot, tone);
    for (const role of roles.filter(({ path, generated }) => !generated && path.split("/").includes(tone))) {
      for (const mode of MODES) {
        const ref = refOf(role, mode);
        // A disabled surface is grey in every tone.
        if (hueOf(ref) === from) assignments = assignRole(snapshot, assignments, role.path, mode, ref.replace(`/${from}/`, `/${hue}/`));
      }
    }
  }
  return exportChanges(snapshot, palette, colors?.coordinates, assignments);
}

const channels = (hex) => [1, 3, 5].map((at) => Number.parseInt(hex.slice(at, at + 2), 16));
const distance = (one, other) => Math.hypot(...channels(one).map((value, i) => value - channels(other)[i]));

/**
 * The shadows of the product. The halo of a focused field is recorded as a colour and not as a
 * role, so it takes the step of Stylos's main hue that is nearest to it, in the hue of the
 * product. Where that step has not changed, the recorded colour stays.
 */
function withHalo(styles, was, palette, from, to) {
  const moved = (value, mode) => {
    const [nearest] = rampPaths(was, from).sort((a, b) => distance(was[a][mode], value) - distance(was[b][mode], value));
    const now = palette[nearest.replace(`${from}/`, `${to}/`)][mode];
    return now === was[nearest][mode] ? value : now;
  };
  return new Map([...styles].map(([name, style]) => [name, {
    ...style,
    layers: style.layers.map((layer) => (layer.color.ref ? layer : {
      ...layer, color: { ...layer.color, values: new Map([...layer.color.values].map(([mode, value]) => [mode, moved(value, mode)])) },
    })),
  }]));
}

/** Stops at a choice that a product does not have. */
function checkSetting(density, hues, setting) {
  const allowed = {
    anchor: density.anchor.candidates, difference: density.difference.candidates,
    ...Object.fromEntries(TONES.map((tone) => [tone, hues])),
  };
  for (const [name, values] of Object.entries(allowed)) {
    if (!values.includes(setting[name])) throw new Error(`${name} is ${JSON.stringify(setting[name])}. A product may choose ${values.join(", ")}`);
  }
  const extra = Object.keys(setting).filter((name) => !(name in allowed));
  if (extra.length) throw new Error(`A setting has no ${extra.join(", ")}. ${DENSITY_FILE} and the palette hold the rest`);
}

/**
 * The tokens of one product: every collection with its colours, the recorded shadows, and
 * tokens.css. `colors` is the draft that Colors downloads, when a person changed the palette there.
 */
export function applySetting(root, choices = {}, colors) {
  const setting = { ...TODAY, ...choices };
  const snapshot = buildColorsSnapshot(root);
  const palette = colors ? importChanges(snapshot, colors) : snapshot.palette;
  checkSetting(loadDensity(root), huesOf(snapshot, palette), setting);
  const tones = Object.fromEntries(TONES.map((tone) => [tone, setting[tone]]));
  const effectStyles = withHalo(loadEffectStyles(root), snapshot.palette, palette, toneHue(snapshot, "primary"), setting.primary);
  const { collections, css } = prepareColorDraft(root, toneDraft(snapshot, tones, colors), { effectStyles });
  return { setting, collections, effectStyles, css };
}
