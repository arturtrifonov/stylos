// What a product chooses, and the tokens that follow from it. The sizes are worked out in
// version.mjs from the anchor and the difference. The colour of a tone is a hue of the palette.
// The choice becomes a draft in the format of Colors, so the reader of those drafts checks it.
// Whoever needs the whole result of a setting asks generator.mjs. The package `@stylos/ui`
// carries this file with what it imports (build-ui-generator.mjs), so a product makes its own
// styles from here, without the contracts and without the icon font.

import { loadEffectStyles } from "./effect-styles.mjs";
import { buildColorsSnapshot } from "../build-colors-data.mjs";
import {
  MODES, assignRole, createDraft, exportChanges, importAssignments, importChanges, noAssignments, rampPaths, withDraftRoles,
} from "./color-changes/model.mjs";
import { prepareColorDraft } from "./color-draft.mjs";
import { renderSizes } from "./size-css.mjs";
import { sizeLevels } from "./size-levels.mjs";
import { ALWAYS, DENSITY_FILE, loadDensity, readBase } from "./version.mjs";

/** The settings used to seed the built-in Stylos project. */
export const TODAY = {
  anchor: 40, difference: 0.2, densities: ["compact", "regular", "spacious"],
  tones: { primary: "indigo", info: "blue", success: "green", warning: "amber", danger: "red" },
};

/** The tones that a product colours. `base` is not one of them: it is the grey of text, borders and pages. */
export const TONES = Object.keys(TODAY.tones);

/** The setting of today with some values changed. It is a copy, so whoever has it may change it. */
export const settingWith = ({ tones, ...choices }) => ({ ...structuredClone(TODAY), ...choices, tones: { ...TODAY.tones, ...tones } });

const refOf = ({ ref }, mode) => ref[mode] ?? ref.default;
const hueOf = (ref) => ref.split("/")[1];

/** The hues that a tone can have: every one with numbered steps, so not black and white. */
export const huesOf = ({ specialScale }, palette) =>
  [...new Set(Object.keys(palette).map((name) => name.split("/")[0]))].filter((hue) => !specialScale.exclude.includes(hue));

/** The hue that a tone has in Stylos. */
export const toneHue = ({ roles }, tone) => hueOf(refOf(roles.find(({ path }) => path === `border/${tone}`), MODES[0]));

/**
 * The roles that follow the hue of a tone, each with what it points to in one theme. A disabled
 * surface is grey in every tone, so it is not one of them.
 */
function followers(snapshot, roles, tone) {
  const from = toneHue(snapshot, tone);
  return roles.filter(({ path, generated }) => !generated && path.split("/").includes(tone))
    .flatMap((role) => MODES.map((mode) => ({ path: role.path, mode, ref: refOf(role, mode) })))
    .filter(({ ref }) => hueOf(ref) === from);
}

/** The roles of a tone, and the step that each one takes in each theme, whatever the hue is. */
export function toneSteps(snapshot, tone) {
  const steps = {};
  for (const { path, mode, ref } of followers(snapshot, snapshot.roles, tone)) (steps[path] ??= {})[mode] = ref.split("/").pop();
  return steps;
}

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
    for (const { path, mode, ref } of followers(snapshot, roles, tone)) {
      assignments = assignRole(snapshot, assignments, path, mode, ref.replace(`/${from}/`, `/${hue}/`));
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

const isGroup = (value) => value !== null && typeof value === "object" && !Array.isArray(value);

/**
 * What is wrong with a setting: the place, such as `tones.danger`, and the reason. An empty list
 * means that a product may have it. Every value has to be there, because the setting of a product
 * must not change when Stylos gets another one.
 */
function settingErrors({ anchor, difference, system }, hues, setting) {
  const errors = [];
  const wrong = (at, reason) => errors.push({ at, reason });
  const oneOf = (at, value, values) => {
    if (!values.includes(value)) wrong(at, `${at} is ${JSON.stringify(value)}. A product may choose ${values.join(", ")}`);
  };
  const known = (group, names, at = "") => {
    for (const name of Object.keys(group)) if (!names.includes(name)) wrong(`${at}${name}`, `A setting has no ${at}${name}. ${DENSITY_FILE} and the palette hold the rest`);
  };
  if (!isGroup(setting)) return [{ at: "", reason: `A setting is a group of values, and not ${JSON.stringify(setting)}` }];

  oneOf("anchor", setting.anchor, anchor.candidates);
  oneOf("difference", setting.difference, difference.candidates);
  const { densities, tones } = setting;
  const names = [...system.densities.keys()];
  if (!Array.isArray(densities) || new Set(densities).size < densities.length || !densities.every((name) => names.includes(name))) {
    wrong("densities", `densities is ${JSON.stringify(densities)}. A product may choose ${names.join(", ")}, each of them once`);
  } else if (!densities.includes(ALWAYS)) wrong("densities", `densities has no ${ALWAYS}. Every product has it, because it applies where nobody names a density`);
  if (isGroup(tones)) {
    for (const tone of TONES) oneOf(`tones.${tone}`, tones[tone], hues);
    known(tones, TONES, "tones.");
  } else wrong("tones", `tones is ${JSON.stringify(tones)}. It has to name a hue for ${TONES.join(", ")}`);
  known(setting, Object.keys(TODAY));
  return errors;
}

/** The hues that a product may choose from, and what is wrong with its setting. */
function readSetting(root, setting, colors) {
  const snapshot = buildColorsSnapshot(root);
  const palette = colors ? importChanges(snapshot, colors) : snapshot.palette;
  const density = loadDensity(root);
  return { snapshot, palette, density, errors: settingErrors(density, huesOf(snapshot, palette), setting) };
}

export const checkSetting = (root, setting, colors) => readSetting(root, setting, colors).errors;

/**
 * The tokens of one product: every collection with its colours, the recorded shadows, and
 * tokens.css, which has every colour and every size. `colors` is the draft that Colors
 * downloads, when a person changed the palette there.
 */
export function applySetting(root, asked, colors) {
  return resolveSetting(root, asked, colors, false);
}

// Revisions contain final bindings. Applying the tone shortcuts a second time
// would silently replace a role that the designer moved back to its original hue.
export function applyBindings(root, asked, bindings) {
  return resolveSetting(root, asked, bindings, true);
}

function resolveSetting(root, asked, colors, bound) {
  const { snapshot, palette, density, errors } = readSetting(root, asked, colors);
  if (errors.length) throw new Error(errors.map(({ reason }) => reason).join("\n"));
  // In one order, so that the same choice always gives the same files.
  const setting = {
    anchor: asked.anchor, difference: asked.difference, densities: [...density.system.densities.keys()].filter((name) => asked.densities.includes(name)),
    tones: Object.fromEntries(TONES.map((tone) => [tone, asked.tones[tone]])),
  };
  const effectStyles = withHalo(loadEffectStyles(root), snapshot.palette, palette, toneHue(snapshot, "primary"), setting.tones.primary);
  const { collections, css } = prepareColorDraft(root, bound ? colors : toneDraft(snapshot, setting.tones, colors), { effectStyles });
  const sizes = renderSizes(sizeLevels(readBase(collections), density.system, setting), setting);
  return { setting, collections, effectStyles, css: `${css}\n${sizes}` };
}
