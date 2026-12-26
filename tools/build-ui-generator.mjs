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
import { systemOf } from "./lib/system.mjs";

export const OUT_DIR = "packages/ui/dist/generator";
const ENTRY = "tools/lib/revision.mjs";

/** A file with every file of the repository that it imports, and that those import. */
function withImports(root, file, found = new Set()) {
  if (found.has(file)) return found;
  found.add(file);
  for (const { fileName } of ts.preProcessFile(readFileSync(path.join(root, file), "utf8")).importedFiles) {
    if (fileName.startsWith(".")) withImports(root, path.join(path.dirname(file), fileName), found);
    // A product installs only what the package needs at work.
    else if (!fileName.startsWith("node:")) throw new Error(`${file} imports ${fileName}, which a product does not have`);
  }
  return found;
}

export function buildGenerator(root, out = path.join(root, OUT_DIR)) {
  const data = readdirSync(path.join(root, "tokens")).filter((name) => name.endsWith(".yaml")).map((name) => `tokens/${name}`);
  const files = [...withImports(root, ENTRY), ...data].sort();
  rmSync(out, { recursive: true, force: true });
  for (const file of files) {
    mkdirSync(path.dirname(path.join(out, file)), { recursive: true });
    copyFileSync(path.join(root, file), path.join(out, file));
  }
  // The generator reads the release from here.
  const { version, build: stylosBuild } = systemOf(root);
  writeFileSync(path.join(out, "package.json"), `${JSON.stringify({ version, stylosBuild, private: true }, null, 2)}\n`);
  return files;
}

if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) {
  const root = path.resolve(fileURLToPath(new URL("..", import.meta.url)));
  console.log(`OK: ${buildGenerator(root).length} files of the generator → ${OUT_DIR}/`);
}
