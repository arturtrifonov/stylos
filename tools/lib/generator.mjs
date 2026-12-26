// The one entry to what a product chooses. The build of a product asks it, and so will the
// service where a person works on a setting, so both get the same files from the same setting.
// It writes nothing.
//
// `choicesOf` says what may be chosen, `checkSetting` says what is wrong with a setting, and
// `generate` gives everything that follows from it.

import { buildColorsSnapshot } from "../build-colors-data.mjs";
import { MODES } from "./color-changes/model.mjs";
import { renderLibrary } from "./figma-library.mjs";
import { drawIcon, openFont, readManifest } from "./icon-preset.mjs";
import { MADE_AS, colorAt } from "./look.mjs";
import { resolveRevision } from "./revision.mjs";
import { loadRegistry } from "./registry.mjs";
import { TODAY, TONES, applySetting, checkSetting, huesOf, toneSteps } from "./setting.mjs";
import { resolve } from "./tokens.mjs";
import { ALWAYS, SIZES, loadDensity } from "./version.mjs";

export { checkSetting };

/** The contrast that a text needs, WCAG 2.2 SC 1.4.3. */
const LEAST = 4.5;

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
export function contrastOf(...colors) {
  const [dark, light] = colors.map((hex) => {
    const [r, g, b] = [1, 3, 5].map((at) => Number.parseInt(hex.slice(at, at + 2), 16) / 255)
      .map((value) => (value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4));
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  }).sort((a, b) => a - b);
  return (light + 0.05) / (dark + 0.05);
}

/**
 * The filled buttons whose text is hard to read, at the state where it is hardest. Only the
 * tones that a person changed count: Stylos has such colours itself, and they are not the
 * choice of the product.
 */
function remarksOf(entries, { setting, collections }, before) {
  const button = filledButton(entries);
  const states = MADE_AS.button.states.filter((state) => state !== "disabled");
  return TONES.filter((tone) => setting.tones[tone] !== before.tones[tone]).flatMap((tone) => MODES.flatMap((theme) => {
    const color = (role) => resolve(collections, "color", role, theme).value;
    const [lowest] = states.map((state) => ({ state, contrast: contrastOf(color(button("text", tone, state)), color(button("fill", tone, state))) }))
      .sort((a, b) => a.contrast - b.contrast);
    // Two digits, but 4.499 is not written as the 4.5 that it does not reach.
    const contrast = Math.min(Math.round(lowest.contrast * 100), LEAST * 100 - 1) / 100;
    return lowest.contrast < LEAST ? [{ tone, hue: setting.tones[tone], theme, state: lowest.state, contrast, least: LEAST }] : [];
  }));
}

/**
 * Everything that follows from a setting: the styles, the heights of the five
 * sizes in each density, remarks, and the library for Figma. `before` is the setting that a
 * person started from, the last published one. Without one it is that of Stylos. `colors` is
 * the draft that Colors downloads. A setting that a product may not have stops it.
 */
export async function generate(root, setting, { before, colors } = {}) {
  return renderProduct(root, applySetting(root, setting, colors), before);
}

/** The saved inputs also feed the offline build. Figma gets the identity of
 * the revision together with the generated objects, never the editable draft. */
export async function generateRevision(root, record) {
  const product = resolveRevision(root, record);
  const { projectId, revision, system: { build } } = record;
  const result = await renderProduct(root, product);
  result.library.project = { projectId, revision, build };
  return result;
}

async function renderProduct(root, product, before) {
  const entries = loadRegistry(root);
  icons ??= await readIcons(root, entries);
  const library = renderLibrary(root, entries, product, icons);
  return {
    settings: product.setting,
    css: product.css,
    heights: heightsOf(library),
    remarks: remarksOf(entries, product, before ?? TODAY),
    library,
  };
}
