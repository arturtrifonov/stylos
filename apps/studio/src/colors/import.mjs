import { importChanges, importAssignments } from "../../../../tools/lib/color-changes/model.mjs";

function fields(input, allowed) {
  const unknown = Object.keys(input).filter(key => !allowed.includes(key));
  if (unknown.length) throw new Error("Unsupported fields: " + unknown.join(", "));
}

// Colors exports a patch against the release. Validate against that source
// first, then overlay only explicitly named cells on this project's draft.
export function previewImport(snapshot, engine, config, patch) {
  if (!patch || typeof patch !== "object") throw new Error("Select a Colors change file.");
  fields(patch, ["format", "version", "base", "changes", "coordinates", "roles", "scale"]);
  const unsupported = new Set();
  for (const list of ["changes", "roles", "scale"]) {
    if (patch[list] === undefined) continue;
    if (!Array.isArray(patch[list])) throw new Error("Invalid " + list + " list.");
    for (const entry of patch[list]) {
      fields(entry, [list === "scale" ? "template" : "path", "mode", "before", "after"]);
      if (!["light","dark"].includes(entry.mode)) unsupported.add(entry.mode);
    }
  }
  for (const key of Object.keys(patch.coordinates ?? {})) {
    const mode = key.split(":")[0];
    if (!["light","dark"].includes(mode)) unsupported.add(mode);
  }
  if (unsupported.size) throw new Error("Unsupported themes: " + [...unsupported].join(", "));
  const palette = importChanges(snapshot, patch);
  importAssignments(snapshot, patch, palette);
  const colors = structuredClone(config.colors);
  const changes = [];
  const cells = new Set(Object.keys(patch.coordinates ?? {}));
  for (const { path, mode } of patch.changes) cells.add(mode + ":" + path.slice(8));
  for (const key of cells) {
    const [mode, path] = key.split(":");
    const point = patch.coordinates?.[key];
    const before = colors.palette[path]?.[mode];
    const after = palette[path][mode];
    const original = colors.coordinates[key];
    if (before === after && JSON.stringify(original) === JSON.stringify(point)) continue;
    changes.push({ path, mode, before, after, original, point });
    (colors.palette[path] ??= {})[mode] = after;
    if (point) colors.coordinates[key] = structuredClone(point);
    else delete colors.coordinates[key];
  }
  for (const [entries, bindings] of [[patch.roles, colors.roles], [patch.scale, colors.specialScale]]) {
    for (const entry of entries ?? []) {
      const { mode, after } = entry;
      const path = entry.path ?? entry.template;
      const before = bindings[path][mode];
      if (before !== after) changes.push({ path, mode, before, after });
      bindings[path][mode] = after;
    }
  }
  const configuration = { ...config, colors };
  engine.resolve(configuration);
  if (new TextEncoder().encode(JSON.stringify(configuration)).length > 1024 * 1024 - 1024) {
    throw new Error("This import would exceed the Studio draft size limit.");
  }
  return { configuration, changes };
}
