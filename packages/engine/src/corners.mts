import type { Families, ResolvedFamilies } from "./families.mts";
import type { Foundations } from "./foundations.mts";
import type { GeometryDefinition } from "./geometry.mts";
import { fields, group } from "./fields.mts";

const cornerSteps = ["extra small", "small", "medium", "large", "extra large"] as const;
type Step = typeof cornerSteps[number];
type Row = readonly [number, number, number, number, number];

export interface CornerSetting {
  scale?: number | Row;
  round?: boolean;
}

interface Rule {
  binding: string;
  step: Step | "round";
  focus?: { side: "inside" | "outside"; border: string };
}
export type CornerContract = Record<string, Rule>;

// Medium is the index. In the first three rows every level can have the same finish.
const rows: Row[] = [
  [0, 0, 0, 0, 0], [1, 1, 1, 1, 1], [2, 2, 2, 2, 2],
  [2, 3, 3, 4, 4], [2, 3, 4, 5, 6], [2, 4, 5, 7, 8],
  [2, 4, 6, 8, 10], [2, 5, 7, 9, 12], [3, 5, 8, 11, 13],
  [3, 6, 9, 12, 15], [3, 7, 10, 13, 17], [4, 7, 11, 15, 18],
  [4, 8, 12, 16, 20],
];

/** Callers can display the exact choices without resolving thirteen drafts. */
export const cornerScales = Object.freeze(rows.map(row => Object.freeze(row)));

export function checkCorners(contract: CornerContract, foundations: Foundations, geometry: GeometryDefinition,
  owners: Map<string, string>, families: Families) {
  if (!group(contract) || !Object.keys(contract).length || foundations.radius.zero?.value !== 0 ||
    foundations.radius.round?.value !== 1000 || cornerSteps.some((key, i) => foundations.radius[key]?.value !== rows[6][i])) {
    throw new Error("Missing or inconsistent corner definitions.");
  }
  const seen = new Set<string>();
  for (const [id, rule] of Object.entries(contract)) {
    const { binding, step, focus } = rule;
    const target = geometry.components[binding]?.radius;
    const family = owners.get(id);
    if (!family) throw new Error(`Missing family for ${id}.`);
    const validStep = step === "round" ? !families[family].round : cornerSteps.includes(step);
    const validFocus = !focus || (["inside", "outside"].includes(focus.side) &&
      Number.isFinite(foundations.border[focus.border]?.value));
    if ((families[family].round && families[family].step !== step) ||
      !binding || seen.has(binding) || !validStep || !validFocus ||
      (target && target !== `radius/${step}`)) {
      throw new Error(`Invalid corner rule for ${id}.`);
    }
    seen.add(binding);
  }
  for (const [id, family] of owners) {
    if (families[family].round && !Object.hasOwn(contract, id)) throw new Error(`Missing corner rule for ${id}.`);
  }
}

export function resolveCorners(contract: CornerContract, foundations: Foundations, owners: Map<string, string>,
  families: ResolvedFamilies, setting: CornerSetting = {}) {
  fields(setting, [], "corners", ["scale", "round"]);
  const { scale = 6, round = false } = setting;
  if (typeof round !== "boolean") throw new Error("Invalid corners.round.");
  const row = typeof scale === "number" && Number.isInteger(scale) ? rows[scale] : scale;
  if (!Array.isArray(row) || row.length !== 5 || cornerSteps.some((_, i) =>
    !Number.isFinite(row[i]) || row[i] < 0 || (i > 0 && row[i] < row[i - 1]))) {
    throw new Error("corners.scale must be an integer from 0 to 12 or five nondecreasing nonnegative radii.");
  }
  const radius = { ...foundations.radius };
  cornerSteps.forEach((name, i) => { radius[name] = { ...radius[name], value: row[i] }; });
  const components = Object.fromEntries(Object.entries(contract).map(([id, rule]) => {
    const family = owners.get(id)!;
    const { roundSource, radius: familyTarget } = families[family] ?? {};
    const { binding, focus, step } = rule;
    const target = familyTarget ?? `radius/${step}`;
    const value = target.startsWith("radius/") ? radius[target.slice(7)].value as number : target;
    const offset = focus && (foundations.border[focus.border].value as number) * (focus.side === "inside" ? -1 : 1);
    return [binding, {
      id, family, base: step, target, value,
      ...(focus && offset !== undefined && { focus: { border: focus.border, offset, ...(roundSource && { roundSource }),
        value: typeof value === "string" ? `${binding}/round focus` : Math.max(0, value + offset) } }),
    }] as const;
  }));
  return { radius, corners: { scale, round, components } };
}

export function withCorners(geometry: GeometryDefinition, radius: Foundations[string],
  corners: ReturnType<typeof resolveCorners>["corners"]): GeometryDefinition {
  const components = { ...geometry.components };
  const rows = { ...geometry.rows };
  for (const level of ["object", "element"]) {
    rows[`${level}/round`] = { kind: "radius", from: `${level}/height`, offset: 0, about: "Half the base height" };
  }
  for (const [key, { target, focus }] of Object.entries(corners.components)) {
    components[key] = { ...components[key], radius: target };
    // Keep this row even when Round is off so toggling never replaces Figma variables.
    if (focus?.roundSource) {
      const row = rows[focus.roundSource];
      if (row?.kind !== "radius") throw new Error(`Missing base radius for ${key}.`);
      rows[`${key}/round focus`] = { kind: "radius", from: row.from, offset: focus.offset,
        about: "Focus ring of a rounded control" };
    }
  }
  const radii = Object.fromEntries(Object.entries(radius).map(([key, token]) => [key, token.value as number]));
  return { ...geometry, rows, components, radii };
}
