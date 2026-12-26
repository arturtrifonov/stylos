#!/usr/bin/env node
// The commands that a product runs:
//
//   npx stylos init <address>    connects the product to a project, once
//   npx stylos pull              takes the last published revision
//
// Both only write stylos.json and stylos.lock.json. The build reads them (vite.mjs), so it
// needs no server, and git shows who changed the look of the product and when.

import { existsSync } from "node:fs";
import path from "node:path";

import {
  ADDRESS_FILE, ProjectError, REVISION_FILE, fetchRevision, hasRevision, readAddress, readRevision, writeAddress, writeRevision,
} from "./project.mjs";

const USAGE = `Stylos in your product:

  npx stylos init <address>    connect the product to its project, once
  npx stylos pull              get the last published revision

The service shows the address on the page of the project.`;

const NEXT = `Add the plugin to the config of Vite:

  import { stylos } from "@stylos/ui/vite";

  export default defineConfig({ plugins: [stylos(), svelte()] });

and import the styles once, where the product starts:

  import "@stylos/ui/tokens.css";`;

const percent = (part) => `${Math.round(part * 100)} %`;
/** The settings as a person reads them. */
const spoken = ({ anchor, difference, densities, tones }) => ({
  "height of a medium object": `${anchor} px`, "difference between sizes": percent(difference), densities: densities.join(", "), ...tones,
});

/** What differs between two revisions, line by line. */
function changes(before, after) {
  const [was, is] = [spoken(before), spoken(after)];
  return Object.keys(is).filter((name) => was[name] !== is[name]).map((name) => `${name}: ${was[name]} → ${is[name]}`);
}

async function init(directory, address) {
  if (!address) throw new ProjectError(`Name the address of the project.\n\n${USAGE}`);
  if (!URL.canParse(address) || !/^https?:$/.test(new URL(address).protocol)) throw new ProjectError(`${address} is not an address. It starts with https://.`);
  if (!existsSync(path.join(directory, "package.json"))) throw new ProjectError("There is no package.json here. Run the command in the root directory of the product.");
  const known = existsSync(path.join(directory, ADDRESS_FILE)) ? readAddress(directory).address : null;
  if (known && known !== address) throw new ProjectError(`The product is connected to ${known}. To connect it to another project, delete ${ADDRESS_FILE} first.`);

  const revision = await fetchRevision(address);
  writeAddress(directory, address);
  writeRevision(directory, revision);
  return `${revision.name}, revision ${revision.revision}. The product is connected.\nKeep ${ADDRESS_FILE} and ${REVISION_FILE} in git.\n\n${NEXT}`;
}

/** The revision before this one. A file that a merge in git damaged is simply written again. */
function lastRevision(directory) {
  try {
    return hasRevision(directory) ? readRevision(directory) : null;
  } catch (error) {
    if (error instanceof ProjectError) return null;
    throw error;
  }
}

async function pull(from) {
  const project = readAddress(from);
  if (!project) throw new ProjectError(`There is no ${ADDRESS_FILE} here. Connect the product first: npx stylos init <address>.`);
  const { directory, address } = project;
  const next = await fetchRevision(address);
  const before = lastRevision(directory);
  if (JSON.stringify(before) === JSON.stringify(next)) return `${next.name}: the product has the last revision, ${next.revision}.`;

  writeRevision(directory, next);
  if (!before) return `${next.name}, revision ${next.revision}.`;
  return [`${next.name}: revision ${before.revision} → ${next.revision}.`, ...changes(before.settings, next.settings).map((line) => `  ${line}`), "Build the product to see it."].join("\n");
}

const [command, address, ...rest] = process.argv.slice(2);
try {
  if (["help", "--help", "-h"].includes(command)) console.log(USAGE);
  else if (command === "init" && !rest.length) console.log(await init(process.cwd(), address));
  else if (command === "pull" && address === undefined) console.log(await pull(process.cwd()));
  else throw new ProjectError(USAGE);
} catch (error) {
  if (!(error instanceof ProjectError)) throw error;
  console.error(error.message);
  process.exitCode = 1;
}
