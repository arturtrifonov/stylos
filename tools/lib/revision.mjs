// The portable input shared by the publishing tools and the installed package.
// Version 3 stores project settings by family. Generation still requires the exact pinned build.
import { loadSystemInputs } from "./engine-inputs.mjs";
import { resolvePrepared } from "./setting.mjs";
import { systemOf } from "./system.mjs";

export { configurationOf } from "./setting.mjs";
export const REVISION_FORMAT = "stylos-project-revision";
export const REVISION_VERSION = 3;
export const supportedRevision = version => version === 1 || version === 2 || version === REVISION_VERSION;

const group = (value) => value !== null && typeof value === "object" && !Array.isArray(value);
function fields(value, names, at) {
  if (!group(value)) throw new Error(`Expected an object at ${at}.`);
  for (const key of names) if (!Object.hasOwn(value, key)) throw new Error(`Missing ${at}.${key}.`);
  for (const key of Object.keys(value)) if (!names.includes(key)) throw new Error(`Unknown ${at}.${key}.`);
}

export function resolveConfiguration(root, configuration) {
  return resolvePrepared(loadSystemInputs(root), configuration);
}

export function resolveRevision(root, record) {
  if (record?.format !== REVISION_FORMAT || !supportedRevision(record.version)) {
    throw new Error("Unsupported Stylos project revision format. Update the reader first.");
  }
  fields(record, ["format", "version", "projectId", "revision", "parentRevision", "system", "createdAt",
    "configuration", ...(Object.hasOwn(record, "message") ? ["message"] : [])], "revision");
  const { projectId, revision, parentRevision, system, createdAt, message } = record;
  if (typeof projectId !== "string" || !projectId.trim() || !Number.isSafeInteger(revision) || revision < 1 ||
    parentRevision !== (revision === 1 ? null : revision - 1) || typeof createdAt !== "string" ||
    !Number.isFinite(Date.parse(createdAt)) || (message !== undefined && typeof message !== "string")) {
    throw new Error("Invalid project ID, revision history, date or message.");
  }
  fields(system, ["version", "build"], "system");
  const installed = systemOf(root);
  if (system.version !== installed.version || system.build !== installed.build) {
    throw new Error(`${projectId} revision ${revision} requires Stylos ${system.version} build ${system.build}. Install the matching build or publish a compatible revision.`);
  }
  const inputs = loadSystemInputs(root, installed);
  const migrated = record.version === 1 ? inputs.engine.migrateV1(record.configuration)
    : record.version === 2 ? inputs.engine.migrateV2(record.configuration) : null;
  const { configuration, ...report } = migrated ?? record;
  const result = resolvePrepared(inputs, configuration);
  if (migrated) result.migration = report;
  return result;
}
