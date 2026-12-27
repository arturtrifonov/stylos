// The filesystem boundary for project settings. The portable definition can be
// sent as JSON. Canonical collections and CSS naming stay with the Node adapter.
import { defaultTones, semanticContract } from "./semantic-contract.mjs";
import { loadGeometry } from "./geometry-contract.mjs";
import { loadContrast } from "./contrast-contract.mjs";
import { createEngine } from "../../packages/engine/src/index.mts";
import { buildColorsSnapshot } from "../build-colors-data.mjs";
import { readNaming, runCheck } from "../check-tokens.mjs";
import { loadEffectStyles } from "./effect-styles.mjs";
import { loadSpecialScale } from "./special-colors.mjs";
import { loadSurfaceMotionProfile } from "./surface-motion-profiles.mjs";
import { systemOf } from "./system.mjs";
import { loadCanonical } from "./tokens.mjs";
import { ALWAYS, loadDensity } from "./version.mjs";

/** The settings used to seed the built-in Stylos project. */
export const TODAY = {
  anchor: 40, difference: 0.2, densities: ["compact", "regular", "spacious"],
  tones: { ...defaultTones },
};

export const TONES = Object.keys(TODAY.tones);

export function loadChoices(root) {
  const density = loadDensity(root);
  const choices = {
    scale: { anchors: density.anchor.candidates, differences: density.difference.candidates },
    density: { available: [...density.system.densities.keys()], required: ALWAYS },
    colors: buildColorsSnapshot(root),
    tones: [...TONES],
  };
  const effectStyles = loadEffectStyles(root);
  choices.rules = semanticContract(choices.colors, effectStyles);
  return { choices, density, effectStyles };
}

export function loadColorInputs(root, snapshot, effectStyles = loadEffectStyles(root)) {
  const check = runCheck({ root });
  if (!check.ok) throw new Error(check.errors.join("\n"));
  return {
    snapshot: snapshot ?? buildColorsSnapshot(root),
    collections: loadCanonical(root, [], { derived: false }),
    specialScale: loadSpecialScale(root),
    naming: readNaming(root),
    effectStyles,
    surfaceMotion: loadSurfaceMotionProfile(root),
  };
}

/** Prepare once per release build. No project data is retained here. */
export function loadSystemInputs(root, system = systemOf(root)) {
  const { choices, density, effectStyles } = loadChoices(root);
  const inputs = loadColorInputs(root, choices.colors, effectStyles);
  const contrast = loadContrast(root, inputs.collections);
  const geometry = loadGeometry(root, inputs.collections);
  const definition = { schemaVersion: 4, system, ...choices, contrast, geometry };
  return {
    definition, engine: createEngine(definition), density,
    ...inputs,
  };
}
