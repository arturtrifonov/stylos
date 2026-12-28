// The filesystem boundary for project settings. The portable definition can be
// sent as JSON. CSS names and provenance travel separately to the CSS adapter.
import { defaultTones, semanticContract } from "./semantic-contract.mjs";
import { foundationsOf, stylesOf, cssMetadata } from "./foundation-inputs.mjs";
import { loadComponentContracts } from "./geometry-contract.mjs";
import { loadContrast } from "./contrast-contract.mjs";
import { createEngine } from "../../packages/engine/src/index.mts";
import { buildColorsSnapshot } from "../build-colors-data.mjs";
import { readNaming, runCheck } from "../check-tokens.mjs";
import { loadEffectStyles } from "./effect-styles.mjs";
import { loadSpecialScale } from "./special-colors.mjs";
import { loadSurfaceMotionProfile } from "./surface-motion-profiles.mjs";
import { systemOf } from "./system.mjs";
import { loadCanonical } from "./tokens.mjs";
import { ALWAYS, SIZES, loadDensity } from "./version.mjs";

/** The settings used to seed the built-in Stylos project. */
export const TODAY = {
  anchor: 40, difference: 0.2, densities: ["compact", "regular", "spacious"],
  tones: { ...defaultTones },
};

export const TONES = Object.keys(TODAY.tones);

export function loadChoices(root, snapshot = buildColorsSnapshot(root), effectStyles = loadEffectStyles(root)) {
  const density = loadDensity(root);
  const choices = {
    geometry: { sizes: [...SIZES] },
    scale: { anchors: density.anchor.candidates, differences: density.difference.candidates },
    density: { available: [...density.system.densities.keys()], required: ALWAYS },
    colors: snapshot,
    tones: [...TONES],
  };
  choices.rules = semanticContract(choices.colors, effectStyles);
  return { choices, density, effectStyles };
}

export function loadColorInputs(root) {
  const check = runCheck({ root });
  if (!check.ok) throw new Error(check.errors.join("\n"));
  return {
    snapshot: buildColorsSnapshot(root),
    collections: loadCanonical(root, [], { derived: false }),
    specialScale: loadSpecialScale(root),
    naming: readNaming(root),
    effectStyles: loadEffectStyles(root),
    surfaceMotion: loadSurfaceMotionProfile(root),
  };
}

/** Prepare once per release build. No project data is retained here. */
export function loadSystemInputs(root, system) {
  const inputs = loadColorInputs(root);
  const { choices } = loadChoices(root, inputs.snapshot, inputs.effectStyles);
  for (const { name, modes } of inputs.collections) {
    if (name !== "palette" && name !== "color" && modes.length !== 1) {
      throw new Error(`Expected a single release mode for ${name}, got ${modes.join(", ")}.`);
    }
  }
  const contrast = loadContrast(root, inputs.collections);
  const components = loadComponentContracts(root, inputs.collections);
  const definition = {
    schemaVersion: 9, system: system ?? systemOf(root), ...choices, contrast, ...components,
    foundations: foundationsOf(inputs.collections), styles: stylesOf(inputs.effectStyles), surfaceMotion: inputs.surfaceMotion,
  };
  return { definition, engine: createEngine(definition), cssMetadata: cssMetadata(inputs) };
}
