import { composite, projectColor, relativeLuminance } from "./math.mts";
import type { ColorLayer } from "./math.mts";
import type { Mode } from "../colors.mts";
import type { ResolvedSystem } from "../index.mts";
import { rampPaths, stepOf } from "./ramps.mts";

export type ContrastUse = "text" | "largeText" | "nonText" | "conditional" | "info";
export type ContrastInput = string | ColorLayer;
export interface ContrastPair {
  foreground: ContrastInput;
  background: ContrastInput | null;
  backdrop?: ContrastInput;
  use: ContrastUse;
}

export const criteria = {
  text: { aa: 4.5, aaa: 7 },
  largeText: { aa: 3, aaa: 4.5 },
  nonText: { aa: 3 },
  conditional: { aa: 3 },
  info: {},
} as const;

const textAA = "https://www.w3.org/TR/WCAG22/#contrast-minimum";
const textAAA = "https://www.w3.org/TR/WCAG22/#contrast-enhanced";
const nonTextAA = "https://www.w3.org/TR/WCAG22/#non-text-contrast";

/** Encoded sRGB source-over, then WCAG relative luminance. Never assume a white page. */
export function measureContrast(ink: ColorLayer, surface: ColorLayer, backdrop?: ColorLayer) {
  const background = backdrop ? composite(surface, backdrop) : surface;
  const foreground = composite(ink, background);
  if (background.alpha !== 1) return null;
  const a = relativeLuminance(foreground.rgb), b = relativeLuminance(background.rgb);
  return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
}

export function assessContrast(ratio: number | null, use: ContrastUse) {
  if (!Object.hasOwn(criteria, use)) throw new Error("Unknown contrast use.");
  if (ratio !== null && (!Number.isFinite(ratio) || ratio < 1 || ratio > 21)) throw new Error("Invalid contrast ratio.");
  const limits = criteria[use];
  return (["aa", "aaa"] as const).flatMap(level => {
    if (!(level in limits)) return [];
    const minimum = (limits as Partial<Record<typeof level, number>>)[level]!;
    const source = use === "nonText" || use === "conditional" ? nonTextAA : level === "aa" ? textAA : textAAA;
    const status = ratio === null ? "requires-context" : ratio >= minimum ? "pass" : use === "conditional" ? "warning" : "fail";
    return [{ level, minimum, source, status }] as const;
  });
}

function resolveInput(system: ResolvedSystem, mode: Mode, input: ContrastInput) {
  if (typeof input !== "string") return { layer: structuredClone(input), ref: null, binding: null };
  if (input.startsWith("#")) return { layer: projectColor(input), ref: null, binding: null };
  if (input.startsWith("palette/")) {
    const hex = system.colors.palette[input.slice(8)]?.[mode];
    if (!hex) throw new Error(`Unknown palette colour: ${input}.`);
    return { layer: projectColor(hex), ref: input, binding: null };
  }
  const role = input === "focus/primary" ? system.semantics.focus[mode] : system.semantics.roles[input]?.[mode];
  if (!role) throw new Error(`Unknown colour role: ${input}.`);
  return { layer: projectColor(role.value, role.alpha), ref: role.ref, binding: role.binding, tone: role.tone, template: "template" in role ? role.template ?? null : null };
}

/** A null surface (e.g. a resting ghost button) exposes the surrounding page. */
export function contrastPair(system: ResolvedSystem, mode: Mode, pair: ContrastPair) {
  if (mode !== "light" && mode !== "dark") throw new Error("Unknown contrast mode.");
  const foreground = resolveInput(system, mode, pair.foreground);
  const background = resolveInput(system, mode, pair.background === null ? { rgb: [0, 0, 0], alpha: 0 } : pair.background);
  const base = pair.backdrop === undefined ? undefined : resolveInput(system, mode, pair.backdrop);
  const ratio = measureContrast(foreground.layer, background.layer, base?.layer);
  const checks = assessContrast(ratio, pair.use);
  return { ratio, checks, foreground, background, backdrop: base ?? null,
    status: !checks.length ? "info" : ratio === null ? "requires-context" : "measured" };
}

/** Test either side of a pair against the palette, retaining the original opacity. */
export function paletteContrast(system: ResolvedSystem, mode: Mode, pair: ContrastPair,
  side: "foreground" | "background", paths = Object.keys(system.colors.palette)) {
  const original = contrastPair(system, mode, pair);
  const alpha = original[side].layer.alpha;
  if (pair[side] === null) throw new Error("Select an explicit colour to replace.");
  return paths.map(path => {
    const candidate = resolveInput(system, mode, `palette/${path}`);
    const value = { rgb: candidate.layer.rgb, alpha };
    const ratio = side === "foreground"
      ? measureContrast(value, original.background.layer, original.backdrop?.layer)
      : measureContrast(original.foreground.layer, value, original.backdrop?.layer);
    return { path, ratio, checks: assessContrast(ratio, pair.use) };
  });
}

/** Search the same numbered row by column distance, breaking ties by lower step. */
export function nearestContrastStep(system: ResolvedSystem, mode: Mode, pair: ContrastPair,
  side: "foreground" | "background", level: "aa" | "aaa") {
  const current = contrastPair(system, mode, pair);
  const ref = current[side].ref;
  if (!ref || current.ratio === null || !current.checks.some(c => c.level === level && c.status !== "pass")) return null;
  const path = ref.slice(8);
  if (!Number.isFinite(stepOf(path))) return null;
  const paths = rampPaths(system.colors.palette, path.split("/")[0]);
  const index = paths.indexOf(path);
  return paletteContrast(system, mode, pair, side, paths)
    .map((candidate, i) => ({ ...candidate, distance: Math.abs(i - index) }))
    .filter(candidate => candidate.checks.some(c => c.level === level && c.status === "pass"))
    .sort((a, b) => a.distance - b.distance)[0] ?? null;
}
