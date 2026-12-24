#!/usr/bin/env node
// Makes the components of one product from their contracts, in code and for Figma: the
// styles, the Svelte file and the types of each one, the tokens that they need, and the
// library of a Figma file.
//
//   npm run components:generate
//   npm run components:generate -- --anchor 34 --difference 0.16 --primary teal --danger rose --out build/teal
//
// The options are what a product chooses (lib/setting.mjs): the sizes, and a hue for each
// tone. `--colors <file>` is the draft that Colors downloads, when a person changed the
// palette there. Without options the result is Stylos as it is today.
//
// A contract with a `look` block is enough. Nothing here knows a particular
// component: what a button or a text field does is in tools/recipes/, and what Button or
// Input Text looks like is in its contract.
//
// The result goes to build/generated/, which is ignored by git: a directory for each
// component, tokens.css with the colours, sizes.css with the sizes in every density, and
// figma-library.json, which tools/figma/apply.mts draws inside Figma. The components are
// the same in every setting, because they name only roles and rows. The package does not
// use the result yet: its components are still the ones in packages/ui/src/components/.

import { mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";

import { pascalName, renderProps } from "./build-ui-types.mjs";
import { lookErrors, readVocabulary } from "./lib/look.mjs";
import { renderLibrary } from "./lib/figma-library.mjs";
import { drawIcon, openFont, readManifest } from "./lib/icon-preset.mjs";
import { loadRegistry, slugPath } from "./lib/registry.mjs";
import { TODAY, TONES, applySetting } from "./lib/setting.mjs";
import { renderSizes } from "./lib/size-css.mjs";
import { RECIPES } from "./recipes/index.mjs";
import { connect } from "./recipes/shared.mjs";

export const OUT_DIR = "build/generated";
export const FIGMA_LIBRARY = "figma-library.json";

/** The styles of one component. `entries` are the contracts, where it stands with others. */
export const renderCss = (entry, entries = []) => RECIPES[entry.look.made_as].css(entry, connect(entry, entries));
/** The Svelte file of one component. */
export const renderSvelte = (entry, entries = []) => RECIPES[entry.look.made_as].svelte(entry, connect(entry, entries));

/** Every file of one component, by name. Fails where the contract does not say enough. */
export function renderComponent(entry, vocabulary, entries = []) {
  const errors = lookErrors(entry, vocabulary);
  if (errors.length) throw new Error(errors.join("\n"));
  return new Map([
    [`${slugPath(entry.id)}.css`, renderCss(entry, entries)],
    [`${pascalName(entry.id)}.svelte`, renderSvelte(entry, entries)],
    ["props.ts", renderProps(entry)],
    ...(RECIPES[entry.look.made_as].files?.(entry) ?? []),
  ]);
}

export function buildComponents(root, out = path.join(root, OUT_DIR)) {
  const vocabulary = readVocabulary(root);
  const entries = loadRegistry(root);
  const made = entries.filter(({ look }) => look)
    .map((entry) => ({ entry, files: renderComponent(entry, vocabulary, entries) }));
  rmSync(out, { recursive: true, force: true });
  for (const { entry, files } of made) {
    const dir = path.join(out, slugPath(entry.id));
    mkdirSync(dir, { recursive: true });
    for (const [name, text] of files) writeFileSync(path.join(dir, name), text);
  }
  return made.map(({ entry }) => entry.id);
}

/**
 * The library of one product for Figma. An icon slot starts with the first registered icon,
 * and the marks follow.
 */
export async function libraryOf(root, product) {
  const manifest = readManifest(root);
  const entries = loadRegistry(root);
  const font = await openFont(manifest);
  const names = new Set([manifest.registered[0], ...entries.flatMap(({ look }) => Object.values(look?.marks ?? {}))]);
  const icons = Object.fromEntries([...names].map((name) => [name, drawIcon(font, name).paths[0].d]));
  return renderLibrary(root, entries, product, icons);
}

/** What the choices of a product change: the tokens in CSS, and the library for Figma. */
export async function buildProduct(root, out = path.join(root, OUT_DIR), choices = {}, colors) {
  const product = applySetting(root, choices, colors);
  const library = await libraryOf(root, product);
  mkdirSync(out, { recursive: true });
  writeFileSync(path.join(out, "tokens.css"), product.css);
  writeFileSync(path.join(out, "sizes.css"), renderSizes(library));
  writeFileSync(path.join(out, FIGMA_LIBRARY), `${JSON.stringify(library, null, 1)}\n`);
  return library;
}

const isMain = process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1]);

if (isMain) {
  const root = path.resolve(fileURLToPath(new URL("..", import.meta.url)));
  try {
    const { values } = parseArgs({ options: Object.fromEntries([...Object.keys(TODAY), "colors", "out"].map((name) => [name, { type: "string" }])) });
    const { out: dir = OUT_DIR, colors: file, ...given } = values;
    const choices = Object.fromEntries(Object.entries(given).map(([name, value]) => [name, TONES.includes(name) ? value : Number(value)]));
    const colors = file && JSON.parse(readFileSync(path.resolve(file), "utf8"));
    const out = path.resolve(root, dir);
    if (!out.startsWith(path.join(root, "build") + path.sep)) throw new Error(`--out is ${dir}. The directory is emptied first, so it has to be inside build/`);
    // The choices are checked before anything is deleted.
    applySetting(root, choices, colors);
    console.log(`OK: ${buildComponents(root, out).join(", ")} generated into ${dir}/`);
    const { sets, settings } = await buildProduct(root, out, choices, colors);
    console.log(`OK: ${sets.map(({ name }) => name).join(", ")} for Figma in ${dir}/${FIGMA_LIBRARY}`);
    console.log(`OK: the sizes start from ${settings.anchor} px with a difference of ${settings.difference}, and the colours are ${TONES.map((tone) => `${tone} ${settings[tone]}`).join(", ")}`);
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}
