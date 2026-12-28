import { spaceAt, spaceScale, spacingShifts } from "./spacing.mts";
import type { SpaceDefinition } from "./spacing.mts";

export { spacingShifts };
export const iconScales = Object.freeze([90, 100, 110] as const);
export const iconRows = ["object/icon", "object/icon secondary", "element/icon"] as const;
export const optical = Object.freeze({ part: 10, least: 2 });
export const overhang = (icon: number) => Math.max(optical.least, Math.round(icon / optical.part));

export interface GeometrySetting {
  anchor: number;
  difference: number;
  spacing?: number;
  /** Public sizes in the project. Omission exposes the whole release. */
  sizes?: string[];
  /** Omitted in existing projects, which retain the release icon bindings. */
  iconScale?: number;
}

type Row = ({ kind: "height" | "text"; share: number }
  | { kind: "space"; steps: number[] } | { kind: "radius"; from: string; offset: number }) & { about: string };
type Numbers = Record<string, number>;
type Rows = Record<string, number[]>;
export interface GeometryDefinition {
  sizes: string[];
  shifts: Numbers;
  even: number[];
  fonts: number[];
  minObject: number;
  minText: number;
  space: SpaceDefinition & { names: number[]; extension: number[] };
  icons: { object: number; element: number };
  rows: Record<string, Row>;
  components: Record<string, Record<string, string>>;
  radii: Numbers;
}

export const nearest = (target: number, values: number[]) =>
  values.reduce((best, value) => Math.abs(value - target) <= Math.abs(best - target) ? value : best);
export const round = (n: number) => Number(n.toFixed(6));

function climb(targets: number[], allowed: number[], minimum: number) {
  const values: number[] = [];
  for (const target of targets) {
    const candidate = Math.max(minimum, nearest(target, allowed));
    const previous = values.at(-1);
    const value = previous === undefined || candidate > previous ? candidate : allowed.find(n => n > previous);
    if (value === undefined) throw new Error(`No step above ${previous}.`);
    values.push(value);
  }
  return values;
}

function share(def: GeometryDefinition, name: string) {
  const row = def.rows[name];
  if (!row || !("share" in row) || !Number.isFinite(row.share) || row.share <= 0 || row.share > 1) {
    throw new Error(`Invalid proportion for ${name}.`);
  }
  return row.share;
}

/** Preserve the actual shares behind every resolved row, including a project's icon scale. */
export function withIconScale(def: GeometryDefinition, scale?: number): GeometryDefinition {
  if (scale === undefined) return def;
  if (!iconScales.some(value => value === scale)) throw new Error("Unsupported icon scale.");
  const rows = { ...def.rows };
  for (const name of iconRows) {
    const row = rows[name];
    if (row?.kind !== "height") throw new Error(`Missing icon row ${name}.`);
    const part = name === "object/icon" ? def.icons.object : def.icons.element;
    rows[name] = { ...row, share: round(part * scale / 100) };
  }
  return { ...def, rows };
}

export function geometryLadder(def: GeometryDefinition, { anchor, difference }: GeometrySetting) {
  const shifts = Object.values(def.shifts);
  const lowest = Math.min(...shifts) - def.sizes.indexOf("medium");
  const count = def.sizes.length + Math.max(...shifts) - Math.min(...shifts);
  const targets = Array.from({ length: count }, (_, n) => round(anchor * (1 + (lowest + n) * difference)));
  const objects = climb(targets, def.even, def.minObject);
  const icon = share(def, "object/icon");
  // The reference report uses a strictly rising text ladder. Individual text rows may repeat.
  const text = share(def, "object/text/1100");
  const texts = climb(objects.map(value => value * text), def.fonts, def.minText);
  return objects.map((object, i) => ({
    step: i + 1, target: targets[i], object, icon: nearest(round(object * icon), def.even), text: texts[i],
  }));
}

export function fittedSpaces(space: GeometryDefinition["space"], anchor: number) {
  const fitted = spaceScale(space, anchor);
  return fitted.concat(space.extension.filter(value => value > fitted.at(-1)!));
}

/** The ladder always spans all densities. Omitting a density never renumbers a size. */
export const ladderStart = (def: GeometryDefinition, shift: number) => shift - Math.min(...Object.values(def.shifts));

export function validSizes(available: string[], requested: unknown): requested is string[] {
  return Array.isArray(requested) && requested.includes("medium") &&
    requested.length === available.filter(name => requested.includes(name)).length;
}

/** Project the bindings and the ladder through the same release indices. */
function selectSizes(def: GeometryDefinition, requested?: string[]) {
  if (requested === undefined) return def;
  if (!validSizes(def.sizes, requested)) throw new Error("Choose distinct release sizes including medium.");
  const sizes = def.sizes.filter(name => requested.includes(name));
  const indices = sizes.map(name => def.sizes.indexOf(name));
  const rows: GeometryDefinition["rows"] = {};
  for (const [name, row] of Object.entries(def.rows)) {
    rows[name] = row.kind === "space" ? { ...row, steps: indices.map(i => row.steps[i]) } : row;
  }
  return { ...def, sizes, rows };
}

export function densityRows(def: GeometryDefinition, ladder: ReturnType<typeof geometryLadder>,
  scale: number[], shift: number, spacing = 0, releaseSizes = def.sizes) {
  const start = ladderStart(def, shift);
  const own = def.sizes.map(size => ladder[start + releaseSizes.indexOf(size)]);
  const spaces: Numbers = {};
  for (const [i, name] of def.space.names.entries()) {
    const value = spaceAt(scale, i, shift, spacing);
    if (value === undefined) throw new Error(`Missing distance for space/${name}.`);
    spaces[name] = value;
  }
  const rows: Rows = {};
  for (const [name, row] of Object.entries(def.rows)) {
    if (row.kind === "radius") continue;
    if (row.kind === "space") {
      rows[name] = row.steps.map(step => spaces[step]);
    } else {
      const ratio = share(def, name);
      rows[name] = own.map(({ object }) => row.kind === "height"
        ? nearest(round(object * ratio), def.even)
        : Math.max(def.minText, nearest(round(object * ratio), def.fonts)));
    }
    if (rows[name].length !== def.sizes.length || !rows[name].every(Number.isFinite)) {
      throw new Error(`Invalid geometry row ${name}.`);
    }
  }

  // Base heights are already snapped to the release ladder. Never round a second time.
  for (const [name, row] of Object.entries(def.rows)) {
    if (row.kind !== "radius") continue;
    if (def.rows[row.from]?.kind !== "height") throw new Error(`Missing height for ${name}.`);
    rows[name] = rows[row.from].map(height => Math.max(0, height / 2 + row.offset));
  }

  const components: Record<string, { target: string; values: number[] }> = {};
  const places: Rows = {}, insets: Rows = {};
  for (const [id, properties] of Object.entries(def.components)) {
    for (const [property, target] of Object.entries(properties)) {
      const values = target.startsWith("space/") ? own.map(() => spaces[Number(target.slice(6))])
        : target.startsWith("radius/") ? own.map(() => def.radii[target.slice(7)]) : rows[target];
      if (!values?.every(Number.isFinite)) throw new Error(`Invalid geometry binding ${id}/${property} → ${target}.`);
      components[`${id}/${property}`] = { target, values };
      if (property === "icon" || property === "icon secondary") {
        places[target] = values.map(value => value - overhang(value));
      }
    }
    if (properties["line gap"]) {
      const { text, icon } = properties;
      insets[text] = rows[icon].map((value, i) => (value - rows[text][i]) / 2);
    }
  }
  return { spaces, rows, components, places, insets };
}

export function resolveGeometry(def: GeometryDefinition, setting: GeometrySetting, densities: string[]) {
  def = withIconScale(def, setting.iconScale);
  if (!densities.length || densities.some(mode => !Number.isInteger(def.shifts[mode]))) {
    throw new Error("Unknown geometry density.");
  }
  const ladder = geometryLadder(def, setting);
  const scale = fittedSpaces(def.space, setting.anchor);
  const selected = selectSizes(def, setting.sizes);
  const byDensity = Object.fromEntries(densities.map(mode => [
    mode, densityRows(selected, ladder, scale, def.shifts[mode], setting.spacing, def.sizes),
  ]));
  return { ladder, scale, sizes: selected.sizes, rows: selected.rows, bindings: def.components, byDensity };
}
export type ResolvedGeometry = ReturnType<typeof resolveGeometry>;
