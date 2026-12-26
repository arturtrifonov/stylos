#!/usr/bin/env node
// Puts the components that are made from their contracts into the package:
// packages/ui/src/components/<name>/. Part of `npm run ui:generate`.
//
// The files are kept in git, because the package, the site and the workshop read them as
// they read the components that are written by hand. They are not edited there: a change
// goes into the contract or into a recipe, and a test compares the files with what this makes.

import path from "node:path";
import { fileURLToPath } from "node:url";

import { madeComponents, writeComponents } from "./build-components.mjs";
import { COMPONENTS_DIR } from "./build-ui-types.mjs";

if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) {
  const root = path.resolve(fileURLToPath(new URL("..", import.meta.url)));
  console.log(`OK: ${writeComponents(madeComponents(root), path.join(root, COMPONENTS_DIR)).join(", ")} → ${COMPONENTS_DIR}/`);
}
