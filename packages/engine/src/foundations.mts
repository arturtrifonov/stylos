import type { Mode } from "./colors.mts";
import type { resolveSemantics } from "./colors/semantics.mts";

type Token = {
  type: "number" | "string" | "duration" | "easing" | "color";
  value?: string | number | { value: number; unit: string };
  ref?: string;
  alpha?: number;
};
export type Foundations = Record<string, Record<string, Token>>;
type LayerColor = { ref: string } | { variable: string; values: Record<Mode, { value: string; alpha: number }> };
interface Layer {
  x: number;
  y: number;
  blur: number;
  spread: number;
  color: LayerColor;
}
export type Styles = Record<string, { layers: Layer[] }>;
export interface SurfaceMotion {
  source: { rule: string };
  layers: { level: number; shift: string; scale: number }[];
}

/** Elevation N stacks the base layers through N and the primary layer at N.
 * Keep colour references live across modes, including changes in opacity. */
export function elevationLayers(effect: Foundations[string] = {}) {
  const values = (kind: string) => {
    const prefix = `shadow/${kind}/level-`;
    const result = new Map<number, number>();
    for (const [path, token] of Object.entries(effect)) {
      if (!path.startsWith(prefix)) continue;
      const level = Number(path.slice(prefix.length));
      if (!Number.isInteger(level) || typeof token.value !== "number" || !Number.isFinite(token.value)) {
        throw new Error(`Invalid shadow measurement at ${path}.`);
      }
      result.set(level, token.value);
    }
    return result;
  };
  const elevation = values("elevation");
  const spread = values("spread");
  const levels = [...elevation.keys()].sort((a, b) => a - b);
  const missing = levels.filter(n => !spread.has(n));
  if (missing.length) {
    throw new Error(`effect: shadow/elevation has level${missing.length > 1 ? "s" : ""} ${missing.join(", ")} with no matching shadow/spread. A layer needs both.`);
  }
  const orphan = [...spread.keys()].filter(n => !elevation.has(n));
  if (orphan.length) {
    throw new Error(`effect: shadow/spread has level${orphan.length > 1 ? "s" : ""} ${orphan.join(", ")} with no matching shadow/elevation.`);
  }
  const layer = (n: number, colour: string) => ({
    sourceLevel: n, x: 0, y: elevation.get(n)!, blur: elevation.get(n)!, spread: spread.get(n)!,
    color: { ref: `color/shadow/${colour}` },
  });
  return levels.map((level, i) => ({
    level, layers: [...levels.slice(0, i + 1).map(n => layer(n, "base")), layer(level, "primary")],
  }));
}

export function resolveEffects(styles: Styles, elevations: ReturnType<typeof elevationLayers>,
  semantics: ReturnType<typeof resolveSemantics>) {
  const resolved = structuredClone(styles);
  for (const style of Object.values(resolved)) for (const layer of style.layers) {
    if ("ref" in layer.color) {
      if (!layer.color.ref.startsWith("color/") || !Object.hasOwn(semantics.roles, layer.color.ref.slice(6))) {
        throw new Error(`Missing effect colour ${layer.color.ref}.`);
      }
    } else if (layer.color.variable === "focus/primary") {
      layer.color.values = semantics.focus;
    }
  }
  return { elevations, styles: resolved };
}
