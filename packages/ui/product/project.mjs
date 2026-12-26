// The project of a product: where its settings are published, the revision that the product
// has, and the styles that follow from it. The command line (cli.mjs) writes the two files,
// and the build (vite.mjs) reads them. Only the command line goes to the network.

import { existsSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { REVISION_FORMAT, resolveRevision } from "../dist/generator/tools/lib/revision.mjs";
import { applySetting, checkSetting } from "../dist/generator/tools/lib/setting.mjs";

/** The address of the project. */
export const ADDRESS_FILE = "stylos.json";
/** The revision that the product has, as the service published it. */
export const REVISION_FILE = "stylos.lock.json";
/** Older products can still build their original, settings-only lock files. */
const LEGACY_FORMAT = 1;

const GENERATOR = fileURLToPath(new URL("../dist/generator", import.meta.url));
const parse = (file) => JSON.parse(readFileSync(file, "utf8"));
/** The release of Stylos that the product has installed. */
export const RELEASE = parse(fileURLToPath(new URL("../package.json", import.meta.url))).version;

/** What a person has to read and correct. Everything else is a mistake of the program. */
export class ProjectError extends Error {
  name = "Stylos";
}

/** The nearest directory with this file, from the given one up. */
export function findUp(directory, name) {
  for (let at = path.resolve(directory); ; at = path.dirname(at)) {
    if (existsSync(path.join(at, name))) return at;
    if (at === path.dirname(at)) return null;
  }
}

function readFile(directory, name) {
  try {
    return parse(path.join(directory, name));
  } catch (error) {
    throw new ProjectError(`${path.join(directory, name)} is damaged: ${error.message}. Run npx stylos pull, or take the file from git.`);
  }
}

const isGroup = (value) => value !== null && typeof value === "object" && !Array.isArray(value);
const isText = (value) => typeof value === "string" && value !== "";
/** Compares two releases by their numbers, so that 0.10.0 comes after 0.9.0. */
const isLater = (one, other) => one.localeCompare(other, "en", { numeric: true }) > 0;

export const projectIdOf = (record) => record?.format === REVISION_FORMAT ? record.projectId : record?.id;
export const labelOf = (record) => record.format === REVISION_FORMAT ? record.projectId : record.name;

function resolved(record, from) {
  try {
    return resolveRevision(GENERATOR, record);
  } catch (error) {
    throw new ProjectError(`${from}: ${error.message}`);
  }
}

/**
 * Checks a revision and gives it back. `from` says where it was read. The styles of another
 * release may have other names, so a product takes only a revision of its own release.
 */
export function checkRevision(revision, from) {
  if (revision?.format === REVISION_FORMAT) {
    resolved(revision, from);
    return revision;
  }
  if (!isGroup(revision) || !Number.isInteger(revision.format)) throw new ProjectError(`${from} does not hold the settings of a Stylos project.`);
  if (revision.format !== LEGACY_FORMAT) throw new ProjectError(`${from} has the format ${revision.format}, which Stylos ${RELEASE} cannot read. Update @stylos/ui.`);
  if (Object.keys(revision).some(key => !["format", "id", "name", "revision", "stylos", "settings"].includes(key))) {
    throw new ProjectError(`${from}: unsupported data in a settings-only revision. Publish a full project revision.`);
  }
  const { id, name, revision: number, stylos } = revision;
  if (![id, name, stylos].every(isText) || !Number.isInteger(number)) throw new ProjectError(`${from} has no id, name, revision or release of Stylos.`);
  if (stylos !== RELEASE) {
    const way = isLater(stylos, RELEASE) ? `Update @stylos/ui to ${stylos}`
      : `Publish the project again in the service, and run npx stylos pull. Or install @stylos/ui ${stylos}`;
    throw new ProjectError(`${name}, revision ${number}, is made for Stylos ${stylos}, and the product has ${RELEASE}. ${way}.`);
  }
  const wrong = checkSetting(GENERATOR, revision.settings);
  if (wrong.length) throw new ProjectError([`${from} has settings that Stylos ${RELEASE} does not allow:`, ...wrong.map(({ reason }) => `  ${reason}`)].join("\n"));
  return revision;
}

/** Asks the service for the last published revision. */
export async function fetchRevision(address) {
  let answer;
  try {
    answer = await fetch(address, { headers: { accept: "application/json" }, signal: AbortSignal.timeout(20_000) });
  } catch (error) {
    throw new ProjectError(`${address} does not answer: ${error.cause?.code ?? error.message}.`);
  }
  if (answer.status === 404) throw new ProjectError(`${address} has no published project. Check the address, or publish the project first.`);
  if (!answer.ok) throw new ProjectError(`${address} answers with the error ${answer.status}.`);
  let revision = null;
  try {
    revision = await answer.json();
  } catch { /* A page and not data: the check below says so. */ }
  return checkRevision(revision, address);
}

/** The address in the nearest stylos.json, and the directory of the product. */
export function readAddress(from) {
  const directory = findUp(from, ADDRESS_FILE);
  if (!directory) return null;
  const { project, projectId } = readFile(directory, ADDRESS_FILE);
  if (!isText(project)) throw new ProjectError(`${path.join(directory, ADDRESS_FILE)} has no address in "project".`);
  return { directory, address: project, projectId };
}

export const hasRevision = (directory) => existsSync(path.join(directory, REVISION_FILE));
/** The revision as it stands in the file, which can be of another release. */
export const readRevision = (directory) => readFile(directory, REVISION_FILE);

const write = (directory, name, value) => {
  const file = path.join(directory, name);
  const temporary = `${file}.${process.pid}.tmp`;
  writeFileSync(temporary, `${JSON.stringify(value, null, 2)}\n`);
  renameSync(temporary, file);
};
export const writeAddress = (directory, address, projectId) => write(directory, ADDRESS_FILE, { project: address, projectId });
export const writeRevision = (directory, revision) => write(directory, REVISION_FILE, revision);

/** tokens.css of the product, with a line that says what it was made from. */
export function stylesOf(revision, expectedId) {
  if (expectedId && projectIdOf(revision) !== expectedId) throw new ProjectError(`Expected project ${expectedId} in ${REVISION_FILE}.`);
  const full = revision?.format === REVISION_FORMAT;
  const { css } = full ? resolved(revision, REVISION_FILE) : applySetting(GENERATOR, checkRevision(revision, REVISION_FILE).settings);
  // Without a star the name of a project cannot end the comment.
  const name = labelOf(revision).replaceAll("*", "").replace(/[\r\n]/g, " ");
  return `/* ${name}, revision ${revision.revision}, Stylos ${full ? revision.system.version : revision.stylos}. Made from ${REVISION_FILE} at the build — do not edit. */\n${css}`;
}
