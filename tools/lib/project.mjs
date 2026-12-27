// Local Studio project model. Only the selected revision leaves the workspace.
// Operations return new records so a failed validation or publication cannot
// advance the old one. The server can later persist these as separate documents.
import { compareContrast, contrastReport, defaultContrastPolicy, validateContrastPolicy } from "../../packages/engine/src/index.mts";
import { loadSystemInputs } from "./engine-inputs.mjs";
import { generateRevision } from "./generator.mjs";
import { configurationOf, resolveConfiguration, resolveRevision, REVISION_FORMAT, REVISION_VERSION, supportedRevision } from "./revision.mjs";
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
    contrast: { ...defaultContrastPolicy },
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
  const { contrast = defaultContrastPolicy } = project;
  validateContrastPolicy(contrast);
  return { ...project, contrast: { ...contrast }, revisions: immutable(revisions) };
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
export function migrateDraft(root, project, choices = {}) {
  const { draft } = project;
  if (draft.projectId !== project.id || draft.baseRevision !== project.latestRevision) throw new Error("Invalid or stale draft.");
  const { engine, definition } = loadSystemInputs(root);
  if (draft.system.version !== definition.system.version || !/^[0-9a-f]{64}$/.test(draft.system.build)) {
    throw new Error("Migration requires a draft from the same Stylos release.");
  }
  const legacy = draft.configuration;
  const first = !Object.hasOwn(legacy.colors, "opacity");
  if (first && Object.keys(choices).length) throw new Error("Version 1 has no family choices.");
  const { configuration, ...report } = first ? engine.migrateV1(legacy) : engine.migrateV2(legacy, choices);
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

/** Policy belongs to the project. Changing it never rewrites a lock or a draft. */
export function setContrastPolicy(project, contrast, at = now()) {
  validateContrastPolicy(contrast);
  return { ...project, updatedAt: at, contrast: { ...contrast } };
}

export function analyzeProject(root, project, number, baseline) {
  const { draft, publishedRevision: published } = project;
  let results;
  if (number === undefined) {
    if (draft.projectId !== project.id || draft.baseRevision !== project.latestRevision) throw new Error("Invalid or stale draft.");
    const system = systemOf(root);
    if (draft.system.version !== system.version || draft.system.build !== system.build) throw new Error("Draft requires a different Stylos build.");
    results = resolveConfiguration(root, draft.configuration).contrastResults;
  } else {
    results = resolveRevision(root, revisionOf(project, number)).contrastResults;
  }
  const report = contrastReport(results, project.contrast);
  if (baseline === undefined && published !== null && revisionOf(project, published).system.build === systemOf(root).build) {
    baseline = published;
  }
  if (baseline === undefined) return { ...report, baseline: null };
  const previous = resolveRevision(root, revisionOf(project, baseline)).contrastResults;
  return { ...report, baseline, changes: compareContrast(previous, results) };
}

function describe(notices) {
  const [{ id, ratio, checks }] = notices;
  const levels = checks.map(c => `${c.level.toUpperCase()} needs ${c.minimum} (${c.source})`).join(", ");
  return `${notices.length} contrast findings. First affected use is ${id} at ${Math.floor(ratio * 100) / 100} (${levels}).`;
}

export function contrastWarnings(report) {
  const warnings = report.notices.filter(n => n.action === "warn");
  return warnings.length ? describe(warnings) : null;
}

export async function publishRevision(root, project, number = project.latestRevision, at = now()) {
  const record = revisionOf(project, number);
  const output = await generateRevision(root, record, { policy: project.contrast });
  const blockers = output.contrast.notices.filter(n => n.action === "block");
  if (blockers.length) {
    throw new Error(`Publication blocked by ${describe(blockers)} Run npm run project -- analyze <directory> ${number} for details.`);
  }
  return { project: { ...project, publishedRevision: number, updatedAt: at }, output };
}
