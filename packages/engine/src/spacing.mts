export const spacingShifts = Object.freeze([-3, -2, -1, 0, 1, 2, 3] as const);

/** A release supplies the ordered steps at its reference size and the allowed
 * distances. Fit them together so nearby targets cannot collapse independently. */
export interface SpaceDefinition {
  reference: number;
  steps: number[];
  allowed: number[];
}

type Path = { cost: number; values: number[] };
function better(a: Path | null, b: Path | null) {
  return !a || (b && b.cost < a.cost) ? b : a;
}

/** Preserve release rounding. Prefer the larger distance on ties. The minimum
 * may repeat, all other positions must increase strictly. Keep the remaining
 * allowed distances available when a density crosses the last step. */
export function spaceScale({ reference, steps, allowed }: SpaceDefinition, anchor: number): number[] {
  const positive = (n: number) => Number.isFinite(n) && n > 0;
  const ordered = (values: number[]) => values.length > 0 &&
    values.every((n, i) => positive(n) && (!i || n > values[i - 1]));
  if (!positive(anchor) || !positive(reference) || !ordered(steps) || !ordered(allowed)) {
    throw new Error("Invalid spacing scale.");
  }
  let paths: (Path | null)[] = allowed.map(() => ({ cost: 0, values: [] }));
  for (const [index, value] of steps.entries()) {
    const target = Number(((value * anchor) / reference).toFixed(6));
    let best = paths[0];
    paths = allowed.map((distance, i) => {
      if (i > 0) best = better(best, paths[i - 1]);
      const prior = index ? best : paths[i];
      if (!prior) return null;
      const tie = distance > target ? 1e-6 : 0;
      return { cost: prior.cost + Math.abs(distance - target) - tie, values: [...prior.values, distance] };
    });
  }
  const fitted = paths.reduce(better);
  if (!fitted) throw new Error("Cannot fit the spacing scale.");
  const last = allowed.indexOf(fitted.values.at(-1)!);
  return fitted.values.concat(allowed.slice(last + 1));
}

/** Only density changes the source step. Shared bindings keep the same reference. */
export function spacePosition(position: number, density: number) {
  if (!Number.isInteger(position) || position < 0 || !Number.isInteger(density)) {
    throw new Error("Invalid spacing position or density.");
  }
  return Math.max(0, position + density);
}

export function spaceAt(scale: readonly number[], position: number, density: number, spacing = 0): number | undefined {
  if (!spacingShifts.some(value => value === spacing)) throw new Error("Invalid spacing shift.");
  const base = scale[spacePosition(position, density)];
  // Always start from the fitted distance. Integer percentages preserve half-pixel ties.
  return base === undefined ? undefined : Math.max(1, Math.round(base * (100 + 5 * spacing) / 100));
}
