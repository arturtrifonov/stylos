// The portable input shared by the publishing tools and the installed package.
// An editor gesture (e.g. "make primary teal") is resolved ONCE, before saving.
import { buildColorsSnapshot } from "../build-colors-data.mjs";
import { MODES, exportChanges, importAssignments, importChanges, scaleRef } from "./color-changes/model.mjs";
import { applyBindings, checkSetting, toneDraft } from "./setting.mjs";
import { systemOf } from "./system.mjs";

export const REVISION_FORMAT = "stylos-project-revision";
export const REVISION_VERSION = 1;

const group = (value) => value !== null && typeof value === "object" && !Array.isArray(value);
const byMode = (ref) => Object.fromEntries(MODES.map((mode) => [mode, ref(mode)]));
const authored = (snapshot) => snapshot.roles.filter(({ generated }) => !generated);

function fields(value, names, at) {
  if (!group(value)) throw new Error(`Expected an object at ${at}.`);
  for (const key of names) if (!Object.hasOwn(value, key)) throw new Error(`Missing ${at}.${key}.`);
  for (const key of Object.keys(value)) if (!names.includes(key)) throw new Error(`Unknown ${at}.${key}.`);
}

/** Convert the settings of the original CLI and an optional palette edit into
 * a complete, editable configuration. No reference to a source project remains. */
export function configurationOf(root, settings, edits) {
  const wrong = checkSetting(root, settings, edits);
  if (wrong.length) throw new Error(wrong.map(({ reason }) => reason).join("\n"));
  const { anchor, difference, densities, tones } = settings;
  const snapshot = buildColorsSnapshot(root);
  const draft = toneDraft(snapshot, tones, edits);
  const palette = importChanges(snapshot, draft);
  const assignments = importAssignments(snapshot, draft, palette);
  const roles = Object.fromEntries(authored(snapshot).map(({ path, ref }) =>
    [path, byMode((mode) => assignments.roles[path]?.[mode] ?? ref[mode] ?? ref.default)]));
  const specialScale = Object.fromEntries(Object.keys(snapshot.specialScale.roles).map((template) =>
    [template, byMode((mode) => scaleRef(snapshot, assignments, template, mode))]));
  return {
    scale: { anchor, difference },
    density: { available: [...densities] },
    colors: { palette, coordinates: draft.coordinates, tones: { ...tones }, roles, specialScale },
  };
}

/** Read the complete colour choices, including per-mode exceptions. The older
 * settings view is a summary for the plugin and the focus halo, never a rewrite. */
export function resolveConfiguration(root, configuration) {
  fields(configuration, ["scale", "density", "colors"], "configuration");
  const { scale, density, colors } = configuration;
  fields(scale, ["anchor", "difference"], "scale");
  fields(density, ["available"], "density");
  fields(colors, ["palette", "coordinates", "tones", "roles", "specialScale"], "colors");
  const { palette, coordinates, tones, roles, specialScale } = colors;
  if (!group(palette) || !group(coordinates)) throw new Error("Expected a palette and colour coordinates.");
  for (const [key, point] of Object.entries(coordinates)) fields(point, ["space", "lch"], key);
  const snapshot = buildColorsSnapshot(root);
  fields(roles, authored(snapshot).map(({ path }) => path), "colors.roles");
  fields(specialScale, Object.keys(snapshot.specialScale.roles), "colors.specialScale");
  for (const [key, values] of Object.entries({ ...palette, ...roles, ...specialScale })) fields(values, MODES, key);
  const bindings = exportChanges(snapshot, palette, coordinates, { roles, scale: specialScale });
  return applyBindings(root, { ...scale, densities: density.available, tones }, bindings);
}

export function resolveRevision(root, record) {
  if (record?.format !== REVISION_FORMAT || record.version !== REVISION_VERSION) {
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
  return resolveConfiguration(root, record.configuration);
}
