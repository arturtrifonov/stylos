// Local Studio project model. Only the selected revision leaves the workspace.
// Operations return new records so a failed validation or publication cannot
// advance the old one. The server can later persist these as separate documents.
import { loadSystemInputs } from "./engine-inputs.mjs";
import { generateRevision } from "./generator.mjs";
import { configurationOf, resolveRevision, REVISION_FORMAT, REVISION_VERSION, supportedRevision } from "./revision.mjs";
import { TODAY } from "./setting.mjs";
import { systemOf } from "./system.mjs";

const now = () => new Date().toISOString();
export const DEFAULT_PROJECT = "stylos";

function immutable(value) {
  if (value && typeof value === "object") {
    for (const child of Object.values(value)) immutable(child);
    Object.freeze(value);
  }
  return value;
}

function create(id, name, description, source, at) {
  if (typeof id !== "string" || !id.trim() || typeof name !== "string" || !name.trim()) {
    throw new Error("A project needs an ID and a name.");
  }
  return {
    id, name, description, createdAt: at, updatedAt: at,
    latestRevision: null, publishedRevision: null, revisions: [],
    draft: draftOf(id, source, null),
  };
}

function draftOf(projectId, { system, configuration }, baseRevision) {
  return { projectId, baseRevision, system: structuredClone(system), configuration: structuredClone(configuration) };
}

export function defaultProject(root, at = now()) {
  return create(DEFAULT_PROJECT, "Stylos", "", { system: systemOf(root), configuration: configurationOf(root, TODAY) }, at);
}

function revisionOf(project, number) {
  const record = project.revisions[number - 1];
  if (!record || record.revision !== number || record.projectId !== project.id) {
    throw new Error(`No revision ${number} of ${project.id}.`);
  }
  return record;
}

/** Check identity and order on open. Older records may need a different build,
 * so only resolve the configuration of a revision when we actually use it. */
export function openProject(project) {
  const { revisions, latestRevision, publishedRevision } = project;
  if (!Array.isArray(revisions) || latestRevision !== (revisions.length || null)) throw new Error("Invalid project history.");
  for (let i = 0; i < revisions.length; i++) {
    const record = revisionOf(project, i + 1);
    if (record.format !== REVISION_FORMAT || !supportedRevision(record.version) || record.parentRevision !== (i || null)) {
      throw new Error("Unsupported revision or invalid project history.");
    }
  }
  if (publishedRevision !== null) revisionOf(project, publishedRevision);
  return { ...project, revisions: immutable(revisions) };
}

export function publishedRevision(project) {
  if (project.publishedRevision === null) throw new Error(`${project.id} has no published revision.`);
  return structuredClone(revisionOf(project, project.publishedRevision));
}

export function copyProject(project, { id, name, description = "" }, at = now()) {
  if (id === project.id || id === DEFAULT_PROJECT) throw new Error("Choose a new project ID.");
  return create(id, name, description, publishedRevision(project), at);
}

/** Restore into a working copy. A subsequent save still follows the latest revision. */
export function restoreRevision(project, number, at = now()) {
  return { ...project, updatedAt: at, draft: draftOf(project.id, revisionOf(project, number), project.latestRevision) };
}

/** An explicit upgrade changes only the working copy. Old publications stay pinned. */
export function migrateDraft(root, project) {
  const { draft } = project;
  if (draft.projectId !== project.id || draft.baseRevision !== project.latestRevision) throw new Error("Invalid or stale draft.");
  const { engine, definition } = loadSystemInputs(root);
  if (draft.system.version !== definition.system.version || !/^[0-9a-f]{64}$/.test(draft.system.build)) {
    throw new Error("Migration requires a version 1 draft from the same Stylos release.");
  }
  const { configuration, ...report } = engine.migrateV1(draft.configuration);
  return { draft: { ...draft, configuration, system: definition.system }, report };
}

export function saveRevision(root, project, message = "", at = now()) {
  const { id, latestRevision, draft, revisions } = project;
  if (draft.projectId !== id) throw new Error("This draft belongs to another project.");
  if (draft.baseRevision !== latestRevision || latestRevision !== (revisions.length || null)) {
    throw new Error("This draft is stale. Reopen the project before saving.");
  }
  const record = {
    format: REVISION_FORMAT, version: REVISION_VERSION, projectId: id,
    revision: revisions.length + 1, parentRevision: latestRevision, createdAt: at, message,
    system: structuredClone(draft.system), configuration: structuredClone(draft.configuration),
  };
  resolveRevision(root, record);
  return {
    ...project, updatedAt: at, latestRevision: record.revision,
    revisions: Object.freeze([...revisions, immutable(record)]), draft: draftOf(id, record, record.revision),
  };
}

export async function publishRevision(root, project, number = project.latestRevision, at = now()) {
  const record = revisionOf(project, number);
  const output = await generateRevision(root, record);
  return { project: { ...project, publishedRevision: number, updatedAt: at }, output };
}
