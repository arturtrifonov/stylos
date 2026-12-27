import { MODES, validateAssignments } from "../colors.mts";
import type { ProjectColors } from "../colors.mts";
import { fields } from "../fields.mts";
import type { ProjectConfiguration, SystemDefinition } from "../index.mts";
import { defaultBindings } from "./semantics.mts";
import type { resolveSemantics } from "./semantics.mts";

export type LegacyConfiguration = Omit<ProjectConfiguration, "colors"> & {
  colors: Omit<ProjectColors, "opacity" | "focus" | "tones"> & { tones: Record<string, string> };
};

/** Version 1 stored final paths. Matching a default is ambiguous, including after a manual edit. */
export function migrateBindings(definition: SystemDefinition, legacy: LegacyConfiguration,
  evaluate: (config: ProjectConfiguration) => ReturnType<typeof resolveSemantics>) {
  fields(legacy, ["scale", "density", "colors"], "configuration");
  fields(legacy.colors, ["palette", "coordinates", "tones", "roles", "specialScale"], "colors");
  const { colors: snapshot, rules } = definition;
  const { roles, specialScale, tones, palette } = legacy.colors;
  fields(tones, definition.tones.filter(name => name !== "base"), "tones");
  if (Object.values(tones).some(value => typeof value !== "string")) throw new Error("Invalid version 1 tones.");
  fields(roles, Object.keys(rules.roles), "roles");
  fields(specialScale, Object.keys(snapshot.specialScale.roles), "specialScale");
  for (const [path, pair] of [...Object.entries(roles), ...Object.entries(specialScale)]) fields(pair, MODES, path);
  const configuration: ProjectConfiguration = structuredClone({
    ...legacy,
    colors: { ...legacy.colors, tones: { ...tones, base: rules.defaults.base }, ...defaultBindings(snapshot, rules) },
  });
  const defaults = evaluate(configuration);
  validateAssignments(snapshot, palette, { roles, scale: specialScale });
  const assumedInherited: string[] = [], fixed: string[] = [];
  for (const group of ["roles", "specialScale"] as const) {
    for (const [path, values] of Object.entries(legacy.colors[group])) for (const mode of MODES) {
      const expected = group === "roles" ? defaults.roles[path][mode].ref : defaults.specialScale[path][mode];
      if (expected === values[mode]) assumedInherited.push(`${mode}:${path}`);
      else {
        configuration.colors[group][path][mode] = values[mode];
        fixed.push(`${mode}:${path}`);
      }
    }
  }
  evaluate(configuration);
  return { configuration, assumedInherited, fixed };
}
