import { applyPaletteEdit } from "./colors/palette.mts";
import type { PaletteEdit, PaletteEditResult } from "./colors/palette.mts";
import { fields, group } from "./fields.mts";
import { MODES, huesOf, validateAssignments, validateCoordinates, validatePalette, validateProjections } from "./colors.mts";
import type { ColorDefinition, Palette, ProjectColors } from "./colors.mts";

export { huesOf };
export type { PaletteEdit, PaletteEditResult, PaletteOperation, PaletteTarget } from "./colors/palette.mts";
export type { Mode, ProjectColors } from "./colors.mts";
export { composite, hexFromRgb, projectColor, relativeLuminance, rgbFromHex, toCoordinate } from "./colors/math.mts";
export type { ColorLayer, Coordinate, ProjectedColor, RGB } from "./colors/math.mts";

export interface SystemDefinition {
  schemaVersion: 1;
  system: { version: string; build: string };
  scale: { anchors: number[]; differences: number[] };
  density: { available: string[]; required: string };
  colors: ColorDefinition;
  tones: string[];
}

export interface ProjectConfiguration {
  scale: { anchor: number; difference: number };
  density: { available: string[] };
  colors: ProjectColors;
}

// The first stage resolves the supported choices and their order. The colour
// and size renderers still use their own adapters for derived values.
export interface ResolvedSystem {
  system: SystemDefinition["system"];
  setting: ProjectConfiguration["scale"] & { densities: string[]; tones: ProjectColors["tones"] };
  colors: Omit<ProjectColors, "tones">;
}

export interface Diagnostic { at: string; reason: string }

/** Also accepts the compact choices used by the original CLI. */
export function settingErrors(definition: Pick<SystemDefinition, "scale" | "density" | "tones" | "colors">,
  palette: Palette, setting: unknown): Diagnostic[] {
  const { scale, density, tones: toneNames } = definition;
  const errors: Diagnostic[] = [];
  const wrong = (at: string, reason: string) => errors.push({ at, reason });
  const oneOf = (at: string, value: unknown, values: readonly unknown[]) => {
    if (!values.includes(value)) wrong(at, `${at} is ${JSON.stringify(value)}. A product may choose ${values.join(", ")}`);
  };
  const known = (object: object, names: string[], at = "") => {
    for (const name of Object.keys(object)) if (!names.includes(name)) wrong(`${at}${name}`, `A setting has no ${at}${name}.`);
  };
  if (!group(setting)) return [{ at: "", reason: `A setting is a group of values, and not ${JSON.stringify(setting)}` }];
  oneOf("anchor", setting.anchor, scale.anchors);
  oneOf("difference", setting.difference, scale.differences);
  const { densities, tones } = setting;
  const { available, required } = density;
  if (!Array.isArray(densities) || new Set(densities).size < densities.length || !densities.every(name => available.includes(name))) {
    wrong("densities", `densities is ${JSON.stringify(densities)}. A product may choose ${available.join(", ")}, each of them once`);
  } else if (!densities.includes(required)) wrong("densities", `densities has no ${required}. Every product has it, because it applies where nobody names a density`);
  if (group(tones)) {
    const hues = huesOf(definition.colors, palette);
    for (const tone of toneNames) oneOf(`tones.${tone}`, tones[tone], hues);
    known(tones, toneNames, "tones.");
  } else wrong("tones", `tones is ${JSON.stringify(tones)}. It has to name a hue for ${toneNames.join(", ")}`);
  known(setting, ["anchor", "difference", "densities", "tones"]);
  return errors;
}

export function createEngine(input: SystemDefinition) {
  if (input?.schemaVersion !== 1) throw new Error("Unsupported Stylos system definition.");
  if (!input.system?.version || !/^[0-9a-f]{64}$/.test(input.system.build)) throw new Error("Invalid Stylos system identity.");
  if (!input.density?.available?.includes(input.density.required)) throw new Error("Missing required density.");
  const definition = structuredClone(input);
  const { colors, density, tones: toneNames } = definition;
  const roleNames = colors.roles.filter(role => !role.generated).map(role => role.path);
  const templates = Object.keys(colors.specialScale.roles);

  function validate(configuration: ProjectConfiguration) {
    fields(configuration, ["scale", "density", "colors"], "configuration");
    fields(configuration.scale, ["anchor", "difference"], "scale");
    fields(configuration.density, ["available"], "density");
    fields(configuration.colors, ["palette", "coordinates", "tones", "roles", "specialScale"], "colors");
    const { palette, coordinates, roles, specialScale, tones } = configuration.colors;
    if (!group(palette) || !group(coordinates)) throw new Error("Expected a palette and colour coordinates.");
    for (const [key, point] of Object.entries(coordinates)) fields(point, ["space", "lch"], key);
    fields(roles, roleNames, "colors.roles");
    fields(specialScale, templates, "colors.specialScale");
    for (const bindings of [roles, specialScale]) {
      for (const [key, values] of Object.entries(bindings)) fields(values, MODES, key);
    }
    validatePalette(colors, palette);
    validateCoordinates(coordinates, palette);
    const outside = validateProjections(palette, coordinates);
    validateAssignments(colors, palette, { roles, scale: specialScale });
    const requested = configuration.density.available;
    const errors = settingErrors(definition, palette, { ...configuration.scale, densities: requested, tones });
    if (errors.length) throw new Error(errors.map(({ reason }) => reason).join("\n"));
    return outside;
  }

  function editPalette(configuration: ProjectConfiguration, edit: PaletteEdit): PaletteEditResult {
    validate(configuration);
    if (edit?.kind === "edit" && edit.operation?.kind === "reset" && edit.operation.from !== undefined) {
      validate(edit.operation.from);
    }
    const result = applyPaletteEdit(configuration, colors.palette, edit);
    const outside = new Set(validate(result.configuration));
    return { ...result, outOfGamut: result.changed.filter(key => outside.has(key)) };
  }

  function resolve(configuration: ProjectConfiguration): ResolvedSystem {
    validate(configuration);
    const { palette, coordinates, roles, specialScale, tones } = configuration.colors;
    const requested = configuration.density.available;
    return structuredClone({
      system: definition.system,
      setting: {
        ...configuration.scale,
        densities: density.available.filter(name => requested.includes(name)),
        tones: Object.fromEntries(toneNames.map(name => [name, tones[name]])),
      },
      colors: { palette, coordinates, roles, specialScale },
    });
  }
  return { resolve, editPalette };
}
