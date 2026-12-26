// What a product chooses, and the tokens that follow from it. The sizes are worked out in
// version.mjs from the anchor and the difference. The colour of a tone is a hue of the palette.
// The choice becomes a draft in the format of Colors, so the reader of those drafts checks it.
// Whoever needs the whole result of a setting asks generator.mjs. The package `@stylos/ui`
// carries this file with what it imports (build-ui-generator.mjs), so a product makes its own
// styles from here, without the contracts and without the icon font.

import { huesOf, settingErrors } from "../../packages/engine/src/index.mts";
import { loadChoices, loadSystemInputs, TODAY, TONES } from "./engine-inputs.mjs";
import {
  MODES, assignRole, createDraft, exportChanges, importAssignments, importChanges, noAssignments, rampPaths, scaleRef, withDraftRoles,
} from "./color-changes/model.mjs";
import { renderColorDraft } from "./color-draft.mjs";
import { renderSizes } from "./size-css.mjs";
import { sizeLevels } from "./size-levels.mjs";
import { readBase } from "./version.mjs";

export { TODAY, TONES, huesOf };

/** The setting of today with some values changed. It is a copy, so whoever has it may change it. */
export const settingWith = ({ tones, ...choices }) => ({ ...structuredClone(TODAY), ...choices, tones: { ...TODAY.tones, ...tones } });

const refOf = ({ ref }, mode) => ref[mode] ?? ref.default;
const hueOf = (ref) => ref.split("/")[1];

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
  const effects = structuredClone(styles);
  for (const style of effects.values()) for (const { color } of style.layers) {
    if (!color.ref) for (const [mode, value] of color.values) color.values.set(mode, moved(value, mode));
  }
  return effects;
}

export function checkSetting(root, setting, colors) {
  const { choices } = loadChoices(root);
  const snapshot = choices.colors;
  return settingErrors(choices, colors ? importChanges(snapshot, colors) : snapshot.palette, setting);
}

const byMode = (ref) => Object.fromEntries(MODES.map((mode) => [mode, ref(mode)]));
const authored = (snapshot) => snapshot.roles.filter(({ generated }) => !generated);

/** Convert a compact setting to final bindings once, before saving. */
export function configurationOf(root, settings, edits) {
  return expandSetting(loadChoices(root).choices, settings, edits);
}

function expandSetting(choices, settings, edits) {
  const snapshot = choices.colors;
  const wrong = settingErrors(choices, edits ? importChanges(snapshot, edits) : snapshot.palette, settings);
  if (wrong.length) throw new Error(wrong.map(({ reason }) => reason).join("\n"));
  const { anchor, difference, densities, tones } = settings;
  const draft = toneDraft(snapshot, tones, edits);
  const palette = importChanges(snapshot, draft);
  const assignments = importAssignments(snapshot, draft, palette);
  const roles = Object.fromEntries(authored(snapshot).map(({ path, ref }) =>
    [path, byMode((mode) => assignments.roles[path]?.[mode] ?? ref[mode] ?? ref.default)]));
  const specialScale = Object.fromEntries(Object.keys(snapshot.specialScale.roles).map((template) =>
    [template, byMode((mode) => scaleRef(snapshot, assignments, template, mode))]));
  return {
    scale: { anchor, difference },
    density: { available: [...densities] },
    colors: { palette, coordinates: draft.coordinates, tones: { ...tones }, roles, specialScale },
  };
}

export function applySetting(root, asked, edits) {
  const inputs = loadSystemInputs(root);
  return resolvePrepared(inputs, expandSetting(inputs.definition, asked, edits));
}

/** The legacy colour and size renderers consume the engine's checked choices.
 * Never reapply a tone shortcut to the final per-mode bindings. */
export function resolvePrepared(inputs, configuration) {
  const { setting, colors } = inputs.engine.resolve(configuration);
  const { palette, coordinates, roles, specialScale } = colors;
  const { snapshot, density } = inputs;
  const bindings = exportChanges(snapshot, palette, coordinates, { roles, scale: specialScale });
  const effectStyles = withHalo(inputs.effectStyles, snapshot.palette, palette, toneHue(snapshot, "primary"), setting.tones.primary);
  const { collections, css } = renderColorDraft(inputs, bindings, { effectStyles });
  const sizes = renderSizes(sizeLevels(readBase(collections), density.system, setting), setting);
  return { setting, collections, effectStyles, css: `${css}\n${sizes}` };
}
