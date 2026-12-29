#!/usr/bin/env node
// Makes the components of one product from their contracts, in code and for Figma: the
// styles, the Svelte file and the types of each one, the tokens that they need, and the
// library of a Figma file.
//
//   npm run components:generate
//   npm run components:generate -- --anchor 34 --size-step small --densities regular,compact --primary teal --out build/teal
//
// The options are what a product chooses (lib/setting.mjs): the sizes, the densities, and a
// hue for each tone. lib/generator.mjs works out what follows. `--colors <file>` is the draft
// that Colors downloads, when a person changed the palette there. Without options the result
// is Stylos as it is today.
//
// A contract with a `look` block is enough. Nothing here knows a particular
// component: what a button or a text field does is in tools/recipes/, and what Button or
// Input Text looks like is in its contract.
//
// The result goes to build/generated/, which is ignored by git: a directory for each
// component, tokens.css with the colours and the sizes in every density that the product has,
// and figma-library.json, which tools/figma/apply.mts draws inside Figma. The components are
// the same in every setting, because they name only roles and rows. The package has them too:
// build-ui-components.mjs writes them there.

import { mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";

import { pascalName, renderProps } from "./build-ui-types.mjs";
import { lookErrors, readVocabulary } from "./lib/look.mjs";
import { generate, generateRevision } from "./lib/generator.mjs";
import { loadRegistry, slugPath } from "./lib/registry.mjs";
import { toneLabel, TONES, settingWith } from "./lib/setting.mjs";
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

/** Every component that has a look, with its files. */
export function madeComponents(root) {
  const vocabulary = readVocabulary(root);
  const entries = loadRegistry(root);
  return entries.filter(({ look }) => look).map((entry) => ({ entry, files: renderComponent(entry, vocabulary, entries) }));
}

/** Writes the components, each into its own directory, and leaves everything else there as it is. */
export function writeComponents(made, out) {
  for (const { entry, files } of made) {
    const dir = path.join(out, slugPath(entry.id));
    mkdirSync(dir, { recursive: true });
    for (const [name, text] of files) writeFileSync(path.join(dir, name), text);
  }
  return made.map(({ entry }) => entry.id);
}

export function buildComponents(root, out = path.join(root, OUT_DIR)) {
  const made = madeComponents(root);
  rmSync(out, { recursive: true, force: true });
  return writeComponents(made, out);
}

/** Writes what the setting of a product changes: the styles, and the library for Figma. */
export function writeProduct({ css, library }, out) {
  mkdirSync(out, { recursive: true });
  writeFileSync(path.join(out, "tokens.css"), css);
  writeFileSync(path.join(out, FIGMA_LIBRARY), `${JSON.stringify(library, null, 1)}\n`);
}

const list = text => text.split(",").map(name => name.trim());
const READ = { anchor: Number, "size-step": String, spacing: Number, "icon-scale": Number, densities: list, sizes: list };

/** The setting that the options of the command line ask for. What they leave out is as it is today. */
export function settingOf(options) {
  const given = Object.entries(options);
  return settingWith({
    ...Object.fromEntries(given.filter(([name]) => name in READ).map(([name, text]) => [name.replace(/-([a-z])/g, (_, c) => c.toUpperCase()), text.trim() ? READ[name](text) : null])),
    tones: Object.fromEntries(given.filter(([name]) => TONES.includes(name))),
  });
}

const isMain = process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1]);

if (isMain) {
  const root = path.resolve(fileURLToPath(new URL("..", import.meta.url)));
  try {
    const { values } = parseArgs({ options: Object.fromEntries([...Object.keys(READ), ...TONES, "colors", "revision", "out"].map((name) => [name, { type: "string" }])) });
    const { out: dir = OUT_DIR, colors: file, revision, ...given } = values;
    if (revision !== undefined && (file !== undefined || Object.keys(given).length)) {
      throw new Error("--revision takes a complete project revision. Use only --out with it.");
    }
    const read = (file) => JSON.parse(readFileSync(path.resolve(file), "utf8"));
    const out = path.resolve(root, dir);
    if (!out.startsWith(path.join(root, "build") + path.sep)) throw new Error(`--out is ${dir}. The directory is emptied first, so it has to be inside build/`);
    // It stops at a wrong choice, before anything is deleted.
    const product = revision === undefined
      ? await generate(root, settingOf(given), { colors: file && read(file) })
      : await generateRevision(root, read(revision));
    console.log(`OK: ${buildComponents(root, out).join(", ")} generated into ${dir}/`);
    writeProduct(product, out);
    const { settings: { anchor, sizeStep, densities, tones }, library, remarks } = product;
    console.log(`OK: ${library.sets.map(({ name }) => name).join(", ")} for Figma in ${dir}/${FIGMA_LIBRARY}`);
    console.log(`OK: the sizes start from ${anchor} px with a ${sizeStep} size step in ${densities.join(", ")}, and the colours are ${TONES.map((tone) => `${tone} ${toneLabel(tones[tone])}`).join(", ")}`);
    for (const { tone, theme, state, contrast, least } of remarks) console.log(`NOTE: the text of a ${tone} button has a contrast of ${contrast} in the ${theme} theme (${state}), below ${least}`);
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}
