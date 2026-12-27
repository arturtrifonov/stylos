// The one entry to what a product chooses. The build of a product asks it, and so will the
// service where a person works on a setting, so both get the same files from the same setting.
// It writes nothing.
//
// `choicesOf` says what may be chosen, `checkSetting` says what is wrong with a setting, and
// `generate` gives everything that follows from it.

import { contrastReport, iconScales, spacingShifts, inMode, measureContrast, projectColor } from "../../packages/engine/src/index.mts";
import { buildColorsSnapshot } from "../build-colors-data.mjs";
import { MODES } from "./color-changes/model.mjs";
import { renderLibrary } from "./figma-library.mjs";
import { drawIcon, openFont, readManifest } from "./icon-preset.mjs";
import { colorAt } from "./look.mjs";
import { resolveRevision } from "./revision.mjs";
import { loadRegistry } from "./registry.mjs";
import { TODAY, TONES, applySetting, checkSetting, huesOf, toneSteps } from "./setting.mjs";
import { ALWAYS, SIZES, loadDensity } from "./version.mjs";

export { checkSetting };

/** The button that carries the colour of a tone: a filled one. Its colours are in the contract. */
function filledButton(entries) {
  const { look } = entries.find(({ id }) => id === "Button");
  return (place, tone, state = "default") => colorAt(look, place, { variant: "base", tone, state });
}

/**
 * What a product may choose. A tone has its roles, each with the step that it takes in a theme,
 * and a sample of every hue: the colour of its filled button. The hues are those of Stylos,
 * without the ones that a draft of Colors adds.
 */
export function choicesOf(root) {
  const { anchor, difference, system } = loadDensity(root);
  const snapshot = buildColorsSnapshot(root);
  const hues = huesOf(snapshot, snapshot.palette);
  const button = filledButton(loadRegistry(root));
  return {
    anchor: anchor.candidates, difference: difference.candidates,
    spacing: [...spacingShifts], iconScale: [...iconScales],
    densities: [...system.densities.keys()], always: ALWAYS, hues,
    tones: Object.fromEntries(TONES.map((tone) => {
      const roles = toneSteps(snapshot, tone);
      const step = roles[button("fill", tone)];
      const sample = (hue) => Object.fromEntries(MODES.map((theme) => [theme, snapshot.palette[`${hue}/${step[theme]}`][theme]]));
      return [tone, { roles, samples: Object.fromEntries(hues.map((hue) => [hue, sample(hue)])) }];
    })),
  };
}

/** They are the same in every setting, and opening the font takes longer than all the rest. */
let icons;
/** The drawings that the library needs: the first registered icon, which every slot starts with, and the marks. */
async function readIcons(root, entries) {
  const manifest = readManifest(root);
  const font = await openFont(manifest);
  const names = new Set([manifest.registered[0], ...entries.flatMap(({ look }) => Object.values(look?.marks ?? {}))]);
  return Object.fromEntries([...names].map((name) => [name, drawIcon(font, name).paths[0].d]));
}

/** The height of an object in each density and size, read from the variables that the styles are made of. */
function heightsOf({ settings: { densities }, collections: { size, density, scale } }) {
  const heights = size.variables["object/height"].values;
  return Object.fromEntries(densities.map((mode) => [mode, Object.fromEntries(SIZES.map((name) => {
    const step = density.variables[heights[size.modes.indexOf(name)].replace("density:", "")];
    return [name, scale.variables[step.values[density.modes.indexOf(mode)].replace("scale:", "")].values[0]];
  }))]));
}

/** The contrast of two colours, from 1 to 21 (WCAG 2.2). */
export function contrastOf(ink, surface) {
  return measureContrast(projectColor(ink), projectColor(surface));
}

// Keep the compact button summary for existing consumers. The full report includes
// unchanged uses too, so a project can enforce its policy on the whole release.
function remarksOf(report, setting, before, snapshot) {
  const enabled = new Set(report.notices.filter(n => n.checks.some(c => c.level === "aa")).map(n => n.id));
  const buttons = report.results.filter(row => row.component === "Button" && row.at.variant === "base"
    && row.part === "text" && row.use === "text" && enabled.has(row.id));
  return TONES.flatMap(tone => MODES.flatMap(theme => {
    const [lowest] = buttons.filter(row => {
      if (row.at.tone !== tone || row.mode !== theme) return false;
      if (inMode(setting.tones[tone], theme) !== inMode(before.tones[tone] ?? TODAY.tones[tone], theme)) return true;
      // Compact settings carry no previous palette. Compare inherited cells against
      // the release, leaving full revision comparisons to compareContrast.
      return [row.foreground, row.background].some(({ ref, layer, binding }) => {
        const original = snapshot.palette[ref.slice(8)]?.[theme];
        return binding !== "inherit" || (original && original.toLowerCase() !== layer.hex);
      });
    }).sort((a, b) => a.ratio - b.ratio);
    if (!lowest) return [];
    const least = lowest.checks[0].minimum;
    const contrast = Math.min(Math.round(lowest.ratio * 100), least * 100 - 1) / 100;
    return [{ tone, hue: inMode(setting.tones[tone], theme), theme, state: lowest.at.state, contrast, least }];
  }));
}

/**
 * Everything that follows from a setting: the styles, the heights of the five
 * sizes in each density, remarks, and the library for Figma. `before` is the setting that a
 * person started from, the last published one. Without one it is that of Stylos. `colors` is
 * the draft that Colors downloads. A setting that a product may not have stops it.
 */
export async function generate(root, setting, { before, colors, policy } = {}) {
  return renderProduct(root, applySetting(root, setting, colors), before, policy);
}

/** The saved inputs also feed the offline build. Figma gets the identity of
 * the revision together with the generated objects, never the editable draft. */
export async function generateRevision(root, record, { policy } = {}) {
  const product = resolveRevision(root, record);
  const { projectId, revision, system: { build } } = record;
  const result = await renderProduct(root, product, TODAY, policy);
  result.library.project = { projectId, revision, build };
  return result;
}

async function renderProduct(root, product, before, policy) {
  const contrast = contrastReport(product.contrastResults, policy);
  const entries = loadRegistry(root);
  icons ??= await readIcons(root, entries);
  const library = renderLibrary(root, entries, product, icons);
  return {
    settings: product.setting,
    css: product.css,
    heights: heightsOf(library),
    contrast,
    remarks: remarksOf(contrast, product.setting, before ?? TODAY, buildColorsSnapshot(root)),
    library,
  };
}
