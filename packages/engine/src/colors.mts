// Validation shared by complete projects and the older, partial colour editor edits.
import { checkCoordinate, projectColor } from "./colors/math.mts";
import type { Coordinate } from "./colors/math.mts";

export const MODES = ["light", "dark"] as const;
export type Mode = typeof MODES[number];
export type BothModes = Record<Mode, string>;
export type Palette = Record<string, BothModes>;
export type Coordinates = Record<string, Coordinate>;
export type Bindings = Record<string, Partial<BothModes>>;
export interface ColorDefinition {
  palette: Palette;
  roles: { path: string; generated: string | null; ref: Record<string, string>; alpha: Record<Mode, number> }[];
  specialScale: { exclude: string[]; roles: Record<string, Record<string, string>> };
}
export interface ProjectColors {
  palette: Palette;
  coordinates: Coordinates;
  tones: Record<string, string | BothModes>;
  opacity: Record<string, Record<Mode, number | "inherit">>;
  focus: BothModes;
  roles: Record<string, BothModes>;
  specialScale: Record<string, BothModes>;
}

export const HEX = /^#[0-9a-f]{6}$/i;
export const HUE = "{hue}";
const PALETTE = "palette/";
const own = Object.hasOwn;
export const paletteHues = (palette: Palette) => [...new Set(Object.keys(palette).map(path => path.split("/")[0]))];
export const huesOf = ({ specialScale }: ColorDefinition, palette: Palette) =>
  paletteHues(palette).filter(hue => !specialScale.exclude.includes(hue));

export function validPath(path: string) {
  const [hue, step] = path.split("/");
  return /^[a-z][a-z0-9-]*\/(?:\d+|black|white)$/.test(path) &&
    (hue === "mono" ? ["black", "white"].includes(step) : /^\d+$/.test(step) && Number(step) >= 25 && Number(step) <= 975 && String(Number(step)) === step);
}

export function validatePalette(snapshot: ColorDefinition, palette: Palette) {
  if (Object.keys(snapshot.palette).some(path => !own(palette, path))) throw new Error("The draft must preserve every source palette token.");
  for (const [path, values] of Object.entries(palette)) {
    if (!validPath(path) || !values || Object.keys(values).length !== 2 || MODES.some(mode => typeof values[mode] !== "string" || !HEX.test(values[mode]))) {
      throw new Error(`Invalid palette token or modes: ${path}.`);
    }
  }
  const steps = new Set(Object.keys(palette).filter(path => !path.startsWith("mono/")).map(path => path.split("/")[1]));
  const hues = new Set(Object.keys(palette).map(path => path.split("/")[0]));
  for (const hue of hues) {
    if (hue === "mono") continue;
    if ([...steps].some(step => !own(palette, `${hue}/${step}`))) throw new Error(`Every hue needs the same steps; ${hue} is incomplete.`);
  }
}

export function validateCoordinates(coordinates: Coordinates, palette: Palette) {
  if (!coordinates || typeof coordinates !== "object" || Array.isArray(coordinates)) throw new Error("Invalid LCH coordinates.");
  for (const [key, point] of Object.entries(coordinates)) {
    const [mode, path] = key.split(":");
    if (!MODES.includes(mode as Mode) || key !== `${mode}:${path}` || !own(palette, path)) {
      throw new Error(`Invalid LCH coordinates: ${key}.`);
    }
    checkCoordinate(point, key);
  }
}

/** Drafts can carry unfinished edits. Check their previews once the palette is complete. */
export function validateProjections(palette: Palette, coordinates: Coordinates): string[] {
  const outside: string[] = [];
  for (const [key, point] of Object.entries(coordinates)) {
    const [mode, path] = key.split(":");
    const projection = projectColor(point);
    if (projection.hex !== palette[path]?.[mode as Mode]?.toLowerCase()) {
      throw new Error(`The LCH coordinates and HEX preview disagree for ${path} (${mode}).`);
    }
    if (!projection.inGamut) outside.push(key);
  }
  return outside;
}

/** Only a disabled role drops its hue (FND-COLOR-08). */
export const scaleKeepsHue = (template: string) => template.split("/").at(-1) !== "disabled";

export function validateRoleBinding(snapshot: ColorDefinition, palette: Palette, path: string, mode: string, ref: string) {
  const role = snapshot.roles.find(item => item.path === path);
  if (!role || role.generated) throw new Error(`Unknown semantic role: ${path}.`);
  if (!MODES.includes(mode as Mode)) throw new Error(`Unknown mode for ${path}: ${mode}.`);
  if (typeof ref !== "string" || !ref.startsWith(PALETTE) || !own(palette, ref.slice(PALETTE.length))) throw new Error(`${path} (${mode}) needs a palette step: ${ref}.`);
}

/** Every generated hue must have the step, so the family stays complete. */
export function validateScaleBinding(snapshot: ColorDefinition, palette: Palette, template: string, mode: string, ref: string) {
  const scale = snapshot.specialScale;
  if (!own(scale.roles, template)) throw new Error(`Unknown special scale role: ${template}.`);
  if (!MODES.includes(mode as Mode)) throw new Error(`Unknown mode for ${template}: ${mode}.`);
  if (typeof ref !== "string" || !ref.startsWith(PALETTE)) throw new Error(`${template} (${mode}) needs a palette step: ${ref}.`);
  const target = ref.slice(PALETTE.length);
  if (scaleKeepsHue(template) && !target.startsWith(`${HUE}/`)) throw new Error(`${template} (${mode}) must keep its own hue.`);
  const hues = target.includes(HUE) ? huesOf(snapshot, palette) : [""];
  for (const hue of hues) if (!own(palette, target.replaceAll(HUE, hue))) throw new Error(`${template} (${mode}) needs ${target.replaceAll(HUE, hue)}, which the palette does not have.`);
}

export function validateAssignments(snapshot: ColorDefinition, palette: Palette, { roles, scale }: { roles: Bindings; scale: Bindings }) {
  for (const [path, modes] of Object.entries(roles)) for (const [mode, ref] of Object.entries(modes)) validateRoleBinding(snapshot, palette, path, mode, ref);
  for (const [template, modes] of Object.entries(scale)) for (const [mode, ref] of Object.entries(modes)) validateScaleBinding(snapshot, palette, template, mode, ref);
}
