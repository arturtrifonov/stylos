#!/usr/bin/env node
// Makes the components of the system from their contracts, in code and for Figma: the
// styles, the Svelte file and the types of each one, and the library of a Figma file.
//
//   npm run components:generate
//
// A contract with a `look` block is enough. Nothing here knows a particular
// component: what a button or a text field does is in tools/recipes/, and what Button or
// Input Text looks like is in its contract.
//
// The result goes to build/generated/, which is ignored by git: a directory for each
// component, and figma-library.json, which tools/figma/apply.mjs draws inside Figma. The
// package does not use the result yet: its components are still the ones in
// packages/ui/src/components/.
//
// The sizes are rows such as --stylos-object-height, and a row has one value for
// each size of the component. tokens.css does not have the rows yet, so a page has to
// supply them.

import { mkdirSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { pascalName, renderProps } from "./build-ui-types.mjs";
import { lookErrors, readVocabulary } from "./lib/look.mjs";
import { renderLibrary } from "./lib/figma-library.mjs";
import { drawIcon, openFont, readManifest } from "./lib/icon-preset.mjs";
import { loadRegistry, slugPath } from "./lib/registry.mjs";
import { RECIPES } from "./recipes/index.mjs";

export const OUT_DIR = "build/generated";
export const FIGMA_LIBRARY = "figma-library.json";

/** The styles of one component. */
export const renderCss = (entry) => RECIPES[entry.look.made_as].css(entry);
/** The Svelte file of one component. */
export const renderSvelte = (entry) => RECIPES[entry.look.made_as].svelte(entry);

/** Every file of one component, by name. Fails where the contract does not say enough. */
export function renderComponent(entry, vocabulary) {
  const errors = lookErrors(entry, vocabulary);
  if (errors.length) throw new Error(errors.join("\n"));
  return new Map([
    [`${slugPath(entry.id)}.css`, renderCss(entry)],
    [`${pascalName(entry.id)}.svelte`, renderSvelte(entry)],
    ["props.ts", renderProps(entry)],
  ]);
}

export function buildComponents(root, out = path.join(root, OUT_DIR)) {
  const vocabulary = readVocabulary(root);
  const made = loadRegistry(root).filter(({ look }) => look)
    .map((entry) => ({ entry, files: renderComponent(entry, vocabulary) }));
  rmSync(out, { recursive: true, force: true });
  for (const { entry, files } of made) {
    const dir = path.join(out, slugPath(entry.id));
    mkdirSync(dir, { recursive: true });
    for (const [name, text] of files) writeFileSync(path.join(dir, name), text);
  }
  return made.map(({ entry }) => entry.id);
}

/** The library for Figma, at today's setting. An icon slot starts with the first registered icon, and the marks follow. */
export async function buildFigmaLibrary(root, out = path.join(root, OUT_DIR)) {
  const manifest = readManifest(root);
  const entries = loadRegistry(root);
  const font = await openFont(manifest);
  const names = new Set([manifest.registered[0], ...entries.flatMap(({ look }) => Object.values(look?.marks ?? {}))]);
  const icons = Object.fromEntries([...names].map((name) => [name, drawIcon(font, name).paths[0].d]));
  const library = renderLibrary(root, entries, undefined, icons);
  mkdirSync(out, { recursive: true });
  writeFileSync(path.join(out, FIGMA_LIBRARY), `${JSON.stringify(library, null, 1)}\n`);
  return library.sets.map(({ name }) => name);
}

const isMain = process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1]);

if (isMain) {
  const root = path.resolve(fileURLToPath(new URL("..", import.meta.url)));
  try {
    console.log(`OK: ${buildComponents(root).join(", ")} generated into ${OUT_DIR}/`);
    console.log(`OK: ${(await buildFigmaLibrary(root)).join(", ")} for Figma in ${OUT_DIR}/${FIGMA_LIBRARY}`);
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}
