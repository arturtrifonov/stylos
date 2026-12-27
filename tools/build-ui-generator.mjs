#!/usr/bin/env node
// Puts the part of the generator that writes the styles into the package, as
// packages/ui/dist/generator/. Part of `npm run ui:generate`.
//
// A product makes its own tokens.css with it from the setting of its project, on its own
// machine and without a server (packages/ui/product/). The files are copies in the same
// directories as here, so there is one generator and not two. The contracts, the icon font
// and the Figma library stay out, because no style needs them.

import { copyFileSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import ts from "typescript";
import { loadSystemInputs } from "./lib/engine-inputs.mjs";

export const OUT_DIR = "packages/ui/dist/generator";
const ENTRY = "tools/lib/revision.mjs";

/** A file with every file of the repository that it imports, and that those import. */
function withImports(root, file, found = new Map()) {
  if (found.has(file)) return found;
  const source = readFileSync(path.join(root, file), "utf8");
  const { importedFiles } = ts.preProcessFile(source);
  // Node does not strip TypeScript inside node_modules. Ship plain ESM and rewrite relative imports.
  const compile = file.endsWith(".mts") || importedFiles.some(({ fileName }) => fileName.endsWith(".mts"));
  found.set(file, compile ? ts.transpileModule(source, {
    fileName: file,
    compilerOptions: { allowJs: true, target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.ESNext, rewriteRelativeImportExtensions: true },
  }).outputText : source);
  for (const { fileName } of importedFiles) {
    if (fileName.startsWith(".")) withImports(root, path.join(path.dirname(file), fileName), found);
    // A product installs only what the package needs at work.
    else if (!fileName.startsWith("node:")) throw new Error(`${file} imports ${fileName}, which a product does not have`);
  }
  return found;
}

export function buildGenerator(root, out = path.join(root, OUT_DIR)) {
  // Replace the registry reader with its data. Products need neither YAML contracts nor font tools.
  const { definition } = loadSystemInputs(root);
  const compiled = `export const loadContrast = () => (${JSON.stringify(definition.contrast)});\n`;
  const geometry = `export const loadGeometry = () => (${JSON.stringify(definition.geometry)});\n`
    + `export const loadCorners = () => (${JSON.stringify(definition.corners)});\n`;
  const modules = withImports(root, ENTRY, new Map([
    ["tools/lib/contrast-contract.mjs", compiled], ["tools/lib/geometry-contract.mjs", geometry],
  ]));
  rmSync(out, { recursive: true, force: true });
  const files = [];
  for (const [file, text] of modules) {
    const output = file.replace(/\.mts$/, ".mjs");
    mkdirSync(path.dirname(path.join(out, output)), { recursive: true });
    writeFileSync(path.join(out, output), text);
    files.push(output);
  }
  const license = "packages/engine/src/colors/vendor/LICENSE.huetone";
  copyFileSync(path.join(root, license), path.join(out, license));
  files.push(license);
  mkdirSync(path.join(out, "tokens"), { recursive: true });
  for (const name of readdirSync(path.join(root, "tokens")).filter(name => name.endsWith(".yaml"))) {
    const file = `tokens/${name}`;
    copyFileSync(path.join(root, file), path.join(out, file));
    files.push(file);
  }
  // The generator reads the release from here.
  const { version, build: stylosBuild } = definition.system;
  writeFileSync(path.join(out, "package.json"), `${JSON.stringify({ version, stylosBuild, private: true }, null, 2)}\n`);
  return files.sort();
}

if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) {
  const root = path.resolve(fileURLToPath(new URL("..", import.meta.url)));
  console.log(`OK: ${buildGenerator(root).length} files of the generator → ${OUT_DIR}/`);
}
