// Compact CLI settings and Colors drafts enter the same project engine as revisions.
import { analyzeContrast, defaultBindings, huesOf, settingErrors } from "../../packages/engine/src/index.mts";
import { loadChoices, loadSystemInputs, TODAY, TONES } from "./engine-inputs.mjs";
import { createDraft, importAssignments, importChanges } from "./color-changes/model.mjs";
import { renderResolvedColors } from "./color-draft.mjs";
import { renderSizes } from "./size-css.mjs";
import { sizeLevels } from "./size-levels.mjs";
import { readBase } from "./version.mjs";

export { toneSteps } from "./semantic-contract.mjs";
export { TODAY, TONES, huesOf };

// The plugin's version 1 settings summary and CLI use display strings.
export const toneLabel = value => typeof value === "string" ? value : `light ${value.light} / dark ${value.dark}`;

/** The setting of today with some values changed. It is a copy, so whoever has it may change it. */
export const settingWith = ({ tones, ...choices }) => ({ ...structuredClone(TODAY), ...choices, tones: { ...TODAY.tones, ...tones } });

// Settings-only locks predate Base. Full revision inputs always name all six tones.
function compact(setting) {
  const tones = setting?.tones;
  return tones && typeof tones === "object" && !Array.isArray(tones) && !Object.hasOwn(tones, "base")
    ? { ...setting, tones: { ...tones, base: TODAY.tones.base } } : setting;
}

export function checkSetting(root, setting, colors) {
  const { choices } = loadChoices(root);
  const snapshot = choices.colors;
  return settingErrors(choices, colors ? importChanges(snapshot, colors) : snapshot.palette, compact(setting));
}

/** Import explicit Colors assignments as fixed bindings, even on the same row. */
export function configurationOf(root, settings, edits) {
  return expandSetting(loadChoices(root).choices, settings, edits);
}

function expandSetting(choices, input, edits) {
  const snapshot = choices.colors;
  const settings = compact(input);
  const palette = edits ? importChanges(snapshot, edits) : createDraft(snapshot);
  const wrong = settingErrors(choices, palette, settings);
  if (wrong.length) throw new Error(wrong.map(({ reason }) => reason).join("\n"));
  const { anchor, difference, densities, tones } = settings;
  const bindings = defaultBindings(snapshot, choices.rules);
  if (edits) {
    importAssignments(snapshot, edits, palette);
    for (const { path, mode, after } of edits.roles ?? []) bindings.roles[path][mode] = after;
    for (const { template, mode, after } of edits.scale ?? []) bindings.specialScale[template][mode] = after;
  }
  return {
    scale: { anchor, difference },
    density: { available: [...densities] },
    colors: { palette, coordinates: structuredClone(edits?.coordinates ?? {}), tones: structuredClone(tones), ...bindings },
  };
}

export function applySetting(root, asked, edits) {
  const inputs = loadSystemInputs(root);
  return resolvePrepared(inputs, expandSetting(inputs.definition, asked, edits));
}

/** CSS and Figma consume the same resolved references and per-mode opacity. */
export function resolvePrepared(inputs, configuration) {
  const system = inputs.engine.resolve(configuration);
  const { setting, colors, semantics } = system;
  const { collections, effectStyles, css } = renderResolvedColors(inputs, colors.palette, semantics);
  const sizes = renderSizes(sizeLevels(readBase(collections), inputs.density.system, setting), setting);
  return { setting, collections, effectStyles, css: `${css}\n${sizes}`, semantics,
    get contrastResults() { return analyzeContrast(system, inputs.definition.contrast); },
  };
}
