import { indexFamilies, describeComponent, resolveFamilies, migrateFamilies } from "./families.mts";
import type { PreviousConfiguration, CornerChoice, Families, FamilySettings, ComponentState, ResolvedFamilies } from "./families.mts";
export type { Families, FamilySettings, ComponentState, ResolvedFamilies };
import { checkCorners, resolveCorners, withCorners } from "./corners.mts";
import type { CornerSetting, CornerContract } from "./corners.mts";
export { cornerScales } from "./corners.mts";
export type { CornerSetting, CornerContract };
import { elevationLayers, resolveEffects } from "./foundations.mts";
import { queriesFor } from "./inspection/index.mts";
import type { QueryOptions } from "./inspection/index.mts";
export type { QueryOptions };
export type { Finding, InspectionNode } from "./inspection/graph.mts";
import type { Foundations, Styles, SurfaceMotion } from "./foundations.mts";
export type { Foundations, Styles, SurfaceMotion };
export { previewOf } from "./preview.mts";
import { analyzeContrast, contrastReport } from "./colors/diagnostics.mts";
import type { ContrastContract, ContrastPolicy } from "./colors/diagnostics.mts";
import type { ContrastInput } from "./colors/contrast.mts";
import { migrateBindings } from "./colors/migrate.mts";
import type { LegacyConfiguration } from "./colors/migrate.mts";
import { resolveSemantics } from "./colors/semantics.mts";
import type { SemanticRules } from "./colors/semantics.mts";
import { applySemanticEdit } from "./colors/edit-semantics.mts";
import type { SemanticEdit } from "./colors/edit-semantics.mts";
import { applyPaletteEdit } from "./colors/palette.mts";
import type { PaletteEdit, PaletteEditResult } from "./colors/palette.mts";
import { fields, group } from "./fields.mts";
import { MODES, huesOf, validateCoordinates, validatePalette, validateProjections } from "./colors.mts";
import type { ColorDefinition, Palette, ProjectColors } from "./colors.mts";

import { objectRowErrors, iconRows, iconScales, sizeSteps, spacingShifts, resolveGeometry, validSizes } from "./geometry.mts";
import type { GeometryDefinition, GeometrySetting, ResolvedGeometry } from "./geometry.mts";
export { iconScales, spacingShifts, resolveGeometry };
export type { GeometryDefinition, GeometrySetting, ResolvedGeometry };
export { spaceAt, spaceScale } from "./spacing.mts";
export type { SpaceDefinition } from "./spacing.mts";
export type { LegacyConfiguration } from "./colors/migrate.mts";
export type { SemanticEdit } from "./colors/edit-semantics.mts";
export type { ResolvedColor, SemanticRules } from "./colors/semantics.mts";
export { defaultBindings, inMode } from "./colors/semantics.mts";
export { huesOf };
export { measureContrast, assessContrast, contrastPair, paletteContrast, nearestContrastStep } from "./colors/contrast.mts";
export type { ContrastUse, ContrastPair, ContrastInput } from "./colors/contrast.mts";
export { analyzeContrast, contrastReport, compareContrast, defaultContrastPolicy, validateContrastPolicy } from "./colors/diagnostics.mts";
export type { ContrastPolicy, ContrastResult, ContrastContract } from "./colors/diagnostics.mts";
export type { PaletteEdit, PaletteEditResult, PaletteOperation, PaletteTarget } from "./colors/palette.mts";
export type { Mode, ProjectColors } from "./colors.mts";
export { composite, hexFromRgb, projectColor, relativeLuminance, rgbFromHex, toCoordinate } from "./colors/math.mts";
export type { ColorLayer, Coordinate, ProjectedColor, RGB } from "./colors/math.mts";

export interface SystemDefinition {
  schemaVersion: 10;
  families: Families;
  corners: CornerContract;
  foundations: Foundations;
  styles: Styles;
  surfaceMotion: SurfaceMotion | null;
  geometry: GeometryDefinition;
  contrast: ContrastContract;
  rules: SemanticRules;
  system: { version: string; build: string };
  scale: { anchors: number[]; sizeSteps: GeometrySetting["sizeStep"][] };
  density: { available: string[]; required: string };
  colors: ColorDefinition;
  tones: string[];
}

export interface ProjectConfiguration {
  scale: GeometrySetting;
  corners?: CornerSetting;
  families?: FamilySettings;
  density: { available: string[] };
  colors: ProjectColors;
}

export interface ResolvedSystem {
  foundations: Foundations;
  effects: ReturnType<typeof resolveEffects>;
  surfaceMotion: SurfaceMotion | null;
  geometry: ResolvedGeometry;
  families: ResolvedFamilies;
  corners: ReturnType<typeof resolveCorners>["corners"];
  system: SystemDefinition["system"];
  setting: ProjectConfiguration["scale"] & { densities: string[]; tones: ProjectColors["tones"] };
  semantics: ReturnType<typeof resolveSemantics>;
  colors: Omit<ProjectColors, "tones">;
}

export interface Diagnostic { at: string; reason: string }

type SettingChoices = Pick<SystemDefinition, "scale" | "density" | "tones" | "colors"> & {
  geometry: Pick<GeometryDefinition, "sizes">;
};

/** Also accepts the compact choices used by the original CLI. */
export function settingErrors(definition: SettingChoices, palette: Palette, setting: unknown): Diagnostic[] {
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
  oneOf("sizeStep", setting.sizeStep, scale.sizeSteps);
  if (Object.hasOwn(setting, "spacing")) oneOf("spacing", setting.spacing, spacingShifts);
  if (Object.hasOwn(setting, "sizes") && !validSizes(definition.geometry.sizes, setting.sizes)) {
    wrong("sizes", `Choose distinct sizes including medium from ${definition.geometry.sizes.join(", ")}.`);
  }
  if (Object.hasOwn(setting, "iconScale")) oneOf("iconScale", setting.iconScale, iconScales);
  const { densities, tones } = setting;
  const { available, required } = density;
  if (!Array.isArray(densities) || new Set(densities).size < densities.length || !densities.every(name => available.includes(name))) {
    wrong("densities", `densities is ${JSON.stringify(densities)}. A product may choose ${available.join(", ")}, each of them once`);
  } else if (!densities.includes(required)) wrong("densities", `densities has no ${required}. Every product has it, because it applies where nobody names a density`);
  if (group(tones)) {
    const hues = huesOf(definition.colors, palette);
    for (const tone of toneNames) {
      const selection = tones[tone];
      if (group(selection)) {
        known(selection, [...MODES], `tones.${tone}.`);
        for (const mode of MODES) oneOf(`tones.${tone}.${mode}`, selection[mode], hues);
      } else oneOf(`tones.${tone}`, selection, hues);
    }
    known(tones, toneNames, "tones.");
  } else wrong("tones", `tones is ${JSON.stringify(tones)}. It has to name a hue for ${toneNames.join(", ")}`);
  known(setting, ["anchor", "sizeStep", "spacing", "sizes", "iconScale", "densities", "tones"]);
  return errors;
}

export function createEngine(input: SystemDefinition) {
  if (input?.schemaVersion !== 10) throw new Error("Unsupported Stylos system definition.");
  if (!input.system?.version || !/^[0-9a-f]{64}$/.test(input.system.build)) throw new Error("Invalid Stylos system identity.");
  if (!input.density?.available?.includes(input.density.required)) throw new Error("Missing required density.");
  fields(input.contrast, ["pairs"], "contrast");
  if (!Array.isArray(input.contrast.pairs)) throw new Error("Missing contrast data.");
  if (!input.geometry?.sizes?.includes("medium") || !input.density.available.every(name =>
    Number.isInteger(input.geometry.shifts?.[name])) || input.geometry.shifts[input.density.required] !== 0) {
    throw new Error("Missing geometry data.");
  }
  const { geometry } = input;
  if (!input.scale?.anchors?.length || input.scale.sizeSteps?.length !== sizeSteps.length ||
    sizeSteps.some((step, i) => input.scale.sizeSteps[i] !== step)) throw new Error("Invalid size step choices.");
  const rowErrors = objectRowErrors(geometry, input.scale.anchors);
  if (rowErrors.length) throw new Error(rowErrors.join(" "));
  if (geometry.space?.names?.length !== geometry.space?.steps?.length ||
    !geometry.space?.names?.length || !geometry.even?.length || !geometry.fonts?.length ||
    geometry.rows?.["object/height"]?.kind !== "height" || geometry.rows["object/height"].share !== 1 ||
    !iconRows.every(name => {
      const row = geometry.rows[name];
      return row?.kind === "height" && Number.isFinite(row.share) && row.share > 0 && row.share <= 1;
    })) {
    throw new Error("Invalid geometry definition.");
  }
  for (const pair of input.contrast.pairs) {
    if (pair.textRow && geometry.rows[pair.textRow]?.kind !== "text") throw new Error(`Unknown contrast text row ${pair.textRow}.`);
  }
  const definition = structuredClone(input);
  const { foundations, styles, surfaceMotion } = definition;
  if (!foundations?.font || !foundations.radius || !foundations.border || !foundations.effect || !styles?.["focus/base"]) {
    throw new Error("Missing foundation or effect data.");
  }
  const owners = indexFamilies(definition.families);
  checkCorners(definition.corners, foundations, geometry, owners, definition.families);
  function component(id: string, input?: ComponentState, system?: ResolvedSystem) {
    const result = describeComponent(definition.families, owners, id, input, system?.families);
    if (system && result.axes.size && !system.geometry.sizes.includes(result.axes.size)) {
      throw new Error(`Unavailable size for ${id}: ${result.axes.size}.`);
    }
    return result;
  }
  const elevations = elevationLayers(foundations.effect);
  const { colors, density, tones: toneNames } = definition;
  const { rules } = definition;
  fields(rules, ["defaults", "roles", "opacity", "baseTemplates", "focus"], "rules");
  fields(rules.defaults, toneNames, "rules.defaults");
  fields(rules.roles, colors.roles.filter(role => !role.generated).map(role => role.path), "rules.roles");
  for (const [path, rule] of Object.entries(rules.roles)) {
    if (rule.tone !== null && !toneNames.includes(rule.tone)) throw new Error(`Unknown tone at ${path}.`);
  }

  function validate(configuration: ProjectConfiguration) {
    fields(configuration, ["scale", "density", "colors"], "configuration", ["corners", "families"]);
    fields(configuration.scale, ["anchor", "sizeStep"], "scale", ["spacing", "sizes", "iconScale"]);
    fields(configuration.density, ["available"], "density");
    fields(configuration.colors, ["palette", "coordinates", "tones", "roles", "specialScale", "focus", "opacity"], "colors");
    const { palette, coordinates, tones } = configuration.colors;
    if (!group(palette) || !group(coordinates)) throw new Error("Expected a palette and colour coordinates.");
    for (const [key, point] of Object.entries(coordinates)) fields(point, ["space", "lch"], key);
    validatePalette(colors, palette);
    validateCoordinates(coordinates, palette);
    const outside = validateProjections(palette, coordinates);
    const requested = configuration.density.available;
    const errors = settingErrors(definition, palette, { ...configuration.scale, densities: requested, tones });
    if (errors.length) throw new Error(errors.map(({ reason }) => reason).join("\n"));
    const families = resolveFamilies(definition.families, configuration.families, configuration.corners?.round);
    return { outside, families, ...resolveCorners(definition.corners, foundations, owners, families, configuration.corners),
      semantics: resolveSemantics(definition, configuration.colors) };
  }

  function editPalette(configuration: ProjectConfiguration, edit: PaletteEdit): PaletteEditResult {
    validate(configuration);
    if (edit?.kind === "edit" && edit.operation?.kind === "reset" && edit.operation.from !== undefined) {
      validate(edit.operation.from);
    }
    const result = applyPaletteEdit(configuration, colors.palette, edit);
    const outside = new Set(validate(result.configuration).outside);
    return { ...result, outOfGamut: result.changed.filter(key => outside.has(key)) };
  }

  function editSemantics(configuration: ProjectConfiguration, edit: SemanticEdit) {
    const { semantics } = validate(configuration);
    const result = applySemanticEdit(definition, configuration, semantics, edit);
    const after = validate(result.configuration).semantics;
    return { ...result, semantics: after };
  }

  function resolve(configuration: ProjectConfiguration): ResolvedSystem {
    const { semantics, corners, radius, families } = validate(configuration);
    const { tones, ...projectColors } = configuration.colors;
    const requested = configuration.density.available;
    const densities = density.available.filter(name => requested.includes(name));
    const resolved = resolveGeometry(withCorners(geometry, radius, corners), configuration.scale, densities);
    return structuredClone({
      system: definition.system, foundations: { ...foundations, radius }, corners, families, surfaceMotion,
      effects: resolveEffects(styles, elevations, semantics),
      geometry: resolved,
      setting: {
        ...configuration.scale,
        ...(configuration.scale.sizes && { sizes: [...resolved.sizes] }),
        densities,
        tones: Object.fromEntries(toneNames.map(name => [name, tones[name]])),
      },
      colors: projectColors, semantics,
    });
  }
  function migrateV2(legacy: PreviousConfiguration, choices?: Record<string, CornerChoice>) {
    const result = migrateFamilies(legacy, choices);
    validate(result.configuration);
    return result;
  }
  function migrateV1(legacy: LegacyConfiguration) {
    return migrateBindings(definition, legacy, config => validate(config).semantics);
  }
  function analyze(configuration: ProjectConfiguration, policy?: ContrastPolicy, backdrop?: Partial<Record<typeof MODES[number], ContrastInput>>) {
    return contrastReport(analyzeContrast(resolve(configuration), definition.contrast, backdrop), policy);
  }
  function queries(system: ResolvedSystem, options?: QueryOptions) {
    return queriesFor(definition, system, options);
  }
  return { resolve, component, editPalette, editSemantics, migrateV1, migrateV2, analyze, queries };
}
