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
import { isDeepStrictEqual } from "node:util";

import {
  ADDRESS_FILE, ProjectError, REVISION_FILE, checkRevision, fetchRevision, hasRevision, labelOf, projectIdOf, readAddress, readRevision, writeAddress, writeRevision,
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
const spoken = ({ anchor, difference, spacing = 0, sizes, iconScale, densities, tones }) => ({
  sizes: sizes?.join(", ") ?? "all",
  "spacing shift": spacing, "icon scale": iconScale === undefined ? "release" : `${iconScale} %`,
  "height of a medium object": `${anchor} px`, "difference between sizes": percent(difference), densities: densities.join(", "), ...tones,
});

/** What differs between two revisions, line by line. */
function changes(before, after) {
  const [was, is] = [spoken(before), spoken(after)];
  return Object.keys(is).filter((name) => was[name] !== is[name]).map((name) => `${name}: ${was[name]} → ${is[name]}`);
}

function compare(before, next) {
  if (!before.configuration || !next.configuration) {
    return before.settings && next.settings ? changes(before.settings, next.settings) : ["Project revision format changed."];
  }
  const simple = ({ scale, density }) => ({ ...scale, densities: density.available });
  const result = changes(simple(before.configuration), simple(next.configuration));
  const oldCorners = before.configuration.corners ?? {};
  const newCorners = next.configuration.corners ?? {};
  for (const [key, fallback] of [["scale", 6], ["round", false]]) {
    const was = oldCorners[key] ?? fallback;
    const now = newCorners[key] ?? fallback;
    if (!isDeepStrictEqual(was, now)) result.push(`corners.${key}: ${was} → ${now}`);
  }
  const left = before.configuration.families ?? {};
  const right = next.configuration.families ?? {};
  for (const id of Object.keys({ ...left, ...right })) {
    for (const key of ["corners", "shadow"]) {
      const was = left[id]?.[key] ?? "inherit";
      const now = right[id]?.[key] ?? "inherit";
      if (was !== now) result.push(`${id} ${key}: ${was} → ${now}`);
    }
  }
  for (const [part, data] of Object.entries(next.configuration.colors)) {
    const prior = before.configuration.colors[part] ?? {};
    const keys = new Set([...Object.keys(prior), ...Object.keys(data)]);
    const count = [...keys].filter(key => !isDeepStrictEqual(prior[key], data[key])).length;
    if (count) result.push(`${part}: ${count} changed`);
  }
  return result;
}

function checkConnection(project, before, next) {
  const expected = project.projectId ?? projectIdOf(before);
  if (expected && projectIdOf(next) !== expected) {
    throw new ProjectError(`Expected project ${expected}, received ${projectIdOf(next)}. Check the project address.`);
  }
  if (project.projectId && !next.projectId) throw new ProjectError("A linked project requires a full project revision.");
  if (before?.projectId && before.revision === next.revision && !isDeepStrictEqual(before, next)) {
    throw new ProjectError(`The contents of ${expected} revision ${next.revision} changed. Publish a new revision.`);
  }
}

async function init(directory, address) {
  if (!address) throw new ProjectError(`Name the address of the project.\n\n${USAGE}`);
  if (!URL.canParse(address) || !/^https?:$/.test(new URL(address).protocol)) throw new ProjectError(`${address} is not an address. It starts with https://.`);
  if (!existsSync(path.join(directory, "package.json"))) throw new ProjectError("There is no package.json here. Run the command in the root directory of the product.");
  const known = existsSync(path.join(directory, ADDRESS_FILE)) ? readAddress(directory) : null;
  if (known && known.address !== address) throw new ProjectError(`The product is connected to ${known.address}. To connect it to another project, delete ${ADDRESS_FILE} first.`);

  const revision = await fetchRevision(address);
  if (known) checkConnection(known, lastRevision(directory), revision);
  writeAddress(directory, address, revision.projectId);
  writeRevision(directory, revision);
  return `${labelOf(revision)}, revision ${revision.revision}. The product is connected.\nKeep ${ADDRESS_FILE} and ${REVISION_FILE} in git.\n\n${NEXT}`;
}

/** The revision before this one. A file that a merge in git damaged is simply written again. */
function lastRevision(directory) {
  try {
    return hasRevision(directory) ? checkRevision(readRevision(directory), REVISION_FILE) : null;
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
  checkConnection(project, before, next);
  if (next.projectId && !project.projectId) writeAddress(directory, address, next.projectId);
  if (isDeepStrictEqual(before, next)) return `${labelOf(next)}: the product has the last revision, ${next.revision}.`;

  const lines = before ? compare(before, next) : [];
  writeRevision(directory, next);
  if (!before) return `${labelOf(next)}, revision ${next.revision}.`;
  return [`${labelOf(next)}: revision ${before.revision} → ${next.revision}.`, ...lines.map((line) => `  ${line}`), "Build the product to see it."].join("\n");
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
