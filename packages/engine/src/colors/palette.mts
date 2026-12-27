import { MODES, paletteHues } from "../colors.mts";
import type { Mode, Palette, ProjectColors } from "../colors.mts";
import { fields } from "../fields.mts";
import type { ProjectConfiguration } from "../index.mts";
import { channelLimits, projectColor, rgbFromHex, toCoordinate } from "./math.mts";
import type { Coordinate } from "./math.mts";
import { addHue, addStep, insertBetween, interpolate, rampPaths, stepOf, wrapHue } from "./ramps.mts";

type Space = Coordinate["space"];
type Channel = "lightness" | "chroma" | "hue";
type Stop = [step: number, value: number];

export type PaletteTarget =
  | { kind: "paths"; paths: string[] }
  | { kind: "rows"; hues: string[]; range?: [number, number] }
  | { kind: "steps"; steps: number[] }
  | { kind: "all"; excludeHues?: string[] };

type Adjustment = { space: Space; channel: Channel } & (
  | { kind: "set" | "shift" | "scale"; value: number }
  | { kind: "copy"; from: string }
  | { kind: "copyRow"; fromHue: string }
  | { kind: "curve"; operation: "set" | "shift"; points: Stop[] }
);

export type PaletteOperation = Adjustment
  | { kind: "color"; value: string | Coordinate }
  | { kind: "reset"; from?: ProjectConfiguration }
  | { kind: "fitSrgb" };

export type PaletteEdit =
  | { kind: "edit"; target: PaletteTarget; modes: Mode[]; operation: PaletteOperation }
  | { kind: "addHue"; hue: string; from: string }
  | { kind: "addStep"; step: number; space: Space };

export interface PaletteEditResult {
  configuration: ProjectConfiguration;
  /** Keys use the same mode:path notation as project coordinates. */
  changed: string[];
  outOfGamut: string[];
  limited: string[];
}

function selection<T>(values: T[], available: readonly T[], label: string) {
  if (!Array.isArray(values) || !values.length || new Set(values).size !== values.length ||
      ![...values].every(value => available.includes(value))) throw new Error(`Invalid palette ${label}.`);
}

const validStep = (step: number) => Number.isInteger(step) && step >= 25 && step <= 975;

function select(palette: Palette, target: PaletteTarget): string[] {
  const paths = Object.keys(palette);
  const rows = paletteHues(palette).filter(hue => hue !== "mono");
  const numbered = paths.filter(path => !path.startsWith("mono/"));
  switch (target?.kind) {
    case "paths":
      fields(target, ["kind", "paths"], "target");
      selection(target.paths, paths, "paths");
      return target.paths;
    case "steps":
      fields(target, ["kind", "steps"], "target");
      selection(target.steps, numbered.map(stepOf), "steps");
      return numbered.filter(path => target.steps.includes(stepOf(path)));
    case "rows": {
      fields(target, ["kind", "hues"], "target", ["range"]);
      selection(target.hues, rows, "rows");
      const { range = [25, 975] } = target;
      if (!Array.isArray(range) || range.length !== 2 || !validStep(range[0]) || !validStep(range[1]) || range[0] > range[1]) {
        throw new Error("Invalid step range.");
      }
      return numbered.filter(path => target.hues.includes(path.split("/")[0]) && stepOf(path) >= range[0] && stepOf(path) <= range[1]);
    }
    case "all": {
      fields(target, ["kind"], "target", ["excludeHues"]);
      const { excludeHues: exclude = [] } = target;
      if (!Array.isArray(exclude) || exclude.length) selection(exclude, rows, "exclusions");
      return numbered.filter(path => !exclude.includes(path.split("/")[0]));
    }
    default: throw new Error("Unknown palette target.");
  }
}

function read(colors: ProjectColors, path: string, mode: Mode, space: Space) {
  const key = `${mode}:${path}`;
  try {
    return toCoordinate(colors.coordinates[key] ?? rgbFromHex(colors.palette[path][mode]), space);
  } catch (cause) {
    throw new Error(`Cannot express ${key} in ${space}.`, { cause });
  }
}

function checkAdjustment(action: Adjustment, palette: Palette) {
  const names = ["kind", "channel", "space"];
  const { channel, space } = action;
  if (space !== "oklch" && space !== "cielch") throw new Error("Unknown colour space.");
  const index = (["lightness", "chroma", "hue"] as const).indexOf(channel);
  if (index < 0) throw new Error("Invalid channel.");
  const max = channelLimits(space)[index];
  function checkValue(value: number, kind: "set" | "shift" | "scale") {
    if (!Number.isFinite(value) || (kind === "set" && (value < 0 || value > max)) || (kind === "scale" && value < 0)) {
      throw new Error(`Invalid ${channel} adjustment.`);
    }
  }
  switch (action.kind) {
    case "copy":
      fields(action, [...names, "from"], "operation");
      selection([action.from], Object.keys(palette), "source");
      break;
    case "copyRow":
      fields(action, [...names, "fromHue"], "operation");
      selection([action.fromHue], paletteHues(palette).filter(hue => hue !== "mono"), "source");
      break;
    case "curve": {
      fields(action, [...names, "points", "operation"], "operation");
      if (!["set", "shift"].includes(action.operation) || !Array.isArray(action.points) || action.points.length < 2) {
        throw new Error("A curve needs an operation and at least two points.");
      }
      let previous = 0;
      for (const point of action.points) {
        if (!Array.isArray(point) || point.length !== 2 || !validStep(point[0]) || point[0] <= previous) {
          throw new Error("Curve points need increasing step numbers.");
        }
        checkValue(point[1], action.operation);
        previous = point[0];
      }
      break;
    }
    case "set": case "shift": case "scale":
      fields(action, [...names, "value"], "operation");
      checkValue(action.value, action.kind);
      break;
    default: throw new Error("Unknown palette operation.");
  }
  return { index, max };
}

function curveAt(points: Stop[], step: number, angle: boolean) {
  if (step < points[0][0] || step > points[points.length - 1][0]) return undefined;
  const right = points.findIndex(([x], i) => i > 0 && x >= step);
  const [a, start] = points[right - 1], [b, end] = points[right];
  return interpolate(start, end, (step - a) / (b - a), angle);
}

function adjust(colors: ProjectColors, action: Adjustment, limited: string[]) {
  const { index, max } = checkAdjustment(action, colors.palette);
  const { space, channel } = action;
  const kind = action.kind === "curve" ? action.operation : action.kind;

  function valueAt(path: string, mode: Mode) {
    const step = stepOf(path);
    if ((action.kind === "copyRow" || action.kind === "curve") && !Number.isFinite(step)) {
      throw new Error("Row and curve operations require numbered steps.");
    }
    switch (action.kind) {
      case "curve": return curveAt(action.points, step, channel === "hue" && kind === "set");
      case "copy": return read(colors, action.from, mode, space).lch[index];
      case "copyRow": return read(colors, `${action.fromHue}/${step}`, mode, space).lch[index];
      default: return action.value;
    }
  }

  return (path: string, mode: Mode) => {
    const value = valueAt(path, mode);
    if (value === undefined || (kind === "shift" && value === 0) || (kind === "scale" && value === 1)) return;
    if (kind === "shift" && channel === "hue" && value % 360 === 0) return;
    const point = read(colors, path, mode, space);
    const current = point.lch[index];
    let next = value;
    if (kind === "shift" || kind === "scale") {
      const raw = kind === "shift" ? current + value : current * value;
      if (!Number.isFinite(raw)) throw new Error("Invalid adjustment result.");
      next = channel === "hue" ? wrapHue(raw) : Math.max(0, Math.min(max, raw));
      if (channel !== "hue" && next !== raw) limited.push(`${mode}:${path}`);
    }
    if (next === current) return;
    point.lch[index] = next;
    return point;
  };
}

function cellOperation(colors: ProjectColors, defaults: Palette, operation: PaletteOperation, limited: string[]) {
  switch (operation?.kind) {
    case "color": {
      fields(operation, ["kind", "value"], "operation");
      if (typeof operation.value !== "string") fields(operation.value, ["space", "lch"], "value");
      const { source } = projectColor(operation.value);
      return () => source;
    }
    case "fitSrgb":
      fields(operation, ["kind"], "operation");
      return (path: string, mode: Mode) => {
        const point = colors.coordinates[`${mode}:${path}`];
        if (point && !projectColor(point).inGamut) return colors.palette[path][mode];
      };
    case "reset": {
      fields(operation, ["kind"], "operation", ["from"]);
      const base = operation.from?.colors;
      return (path: string, mode: Mode) => {
        const hex = (base?.palette ?? defaults)[path]?.[mode];
        if (!hex) throw new Error(`No reset value for ${path}.`);
        return base?.coordinates[`${mode}:${path}`] ?? hex;
      };
    }
    default:
      if (!operation) throw new Error("Missing palette operation.");
      return adjust(colors, operation, limited);
  }
}

/** Read every cell from the same snapshot. The caller validates the finished configuration. */
export function applyPaletteEdit(configuration: ProjectConfiguration, defaults: Palette, edit: PaletteEdit) {
  const original = configuration.colors;
  const { palette } = original;
  const next = structuredClone(configuration);
  const colors = next.colors;
  const limited: string[] = [];
  switch (edit?.kind) {
    case "addHue": {
      fields(edit, ["kind", "hue", "from"], "edit");
      colors.palette = addHue(palette, edit.hue, edit.from);
      for (const path of rampPaths(palette, edit.from)) for (const mode of MODES) {
        const point = original.coordinates[`${mode}:${path}`];
        if (point) colors.coordinates[`${mode}:${edit.hue}/${stepOf(path)}`] = structuredClone(point);
      }
      break;
    }
    case "addStep": {
      fields(edit, ["kind", "step", "space"], "edit");
      const { step, space } = edit;
      if (!validStep(step)) throw new Error("Invalid step number.");
      const steps = [...new Set(Object.keys(palette).map(stepOf).filter(Number.isFinite))].sort((a, b) => a - b);
      const left = steps.filter(x => x < step).at(-1), right = steps.find(x => x > step);
      if (!left || !right) throw new Error("A new step needs two neighbours.");
      colors.palette = addStep(palette, String(step), (hue, mode) => {
        const a = read(original, `${hue}/${left}`, mode, space);
        const b = read(original, `${hue}/${right}`, mode, space);
        const point = insertBetween(a, b, (step - left) / (right - left));
        colors.coordinates[`${mode}:${hue}/${step}`] = point;
        return projectColor(point).hex;
      });
      break;
    }
    case "edit": {
      fields(edit, ["kind", "target", "modes", "operation"], "edit");
      selection(edit.modes, MODES, "modes");
      const paths = select(palette, edit.target);
      if (!paths.length) throw new Error("Empty palette selection.");
      const apply = cellOperation(original, defaults, edit.operation, limited);
      for (const path of paths) for (const mode of edit.modes) {
        const source = apply(path, mode);
        if (source === undefined) continue;
        const projected = projectColor(source);
        colors.palette[path] = { ...colors.palette[path], [mode]: projected.hex };
        const key = `${mode}:${path}`;
        if (typeof projected.source === "string") delete colors.coordinates[key];
        else colors.coordinates[key] = projected.source;
      }
      break;
    }
    default: throw new Error("Unknown palette edit.");
  }
  const changed: string[] = [];
  for (const [path, values] of Object.entries(colors.palette)) for (const mode of MODES) {
    const key = `${mode}:${path}`;
    const before = original.coordinates[key], after = colors.coordinates[key];
    if (palette[path]?.[mode] !== values[mode] || before?.space !== after?.space ||
        before?.lch.some((value, i) => value !== after.lch[i])) changed.push(key);
  }
  return { configuration: next, changed, limited };
}
