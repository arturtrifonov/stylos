import { fields } from "../fields.mts";
import type { ResolvedSystem } from "../index.mts";
import { MODES } from "../colors.mts";
import type { Mode } from "../colors.mts";
import { contrastPair } from "./contrast.mts";
import type { ContrastInput, ContrastUse } from "./contrast.mts";

type Action = "off" | "warn" | "block";
export interface ContrastPolicy { aa: Action; aaa: Action }
export const defaultContrastPolicy: ContrastPolicy = Object.freeze({ aa: "warn", aaa: "off" });

export function validateContrastPolicy(policy: ContrastPolicy) {
  fields(policy, ["aa", "aaa"], "contrast");
  for (const level of ["aa", "aaa"] as const) {
    if (!["off", "warn", "block"].includes(policy[level])) throw new Error(`Invalid contrast.${level}. Choose off, warn or block.`);
  }
}

export interface ContrastCase {
  component?: string;
  at?: Record<string, string>;
  part: string;
  ink: string;
  surface: string | null;
  use: ContrastUse;
  textRow?: string;
  weight?: number;
}
export interface ContrastContract {
  pairs: ContrastCase[];
  // A release can provide its size rows as JSON until the size engine owns them.
  textSizes: Record<string, Record<string, Record<string, Record<string, number>>>>;
}

export function textUse(px: number, weight: number): ContrastUse {
  if (!Number.isFinite(px) || px <= 0 || !Number.isFinite(weight) || weight <= 0) throw new Error("Missing text metrics.");
  return px >= 24 || (weight >= 700 && px * 3 >= 56) ? "largeText" : "text";
}

function uses(pair: ContrastCase, contract: ContrastContract, system: ResolvedSystem) {
  const groups = new Map<ContrastUse, string[]>();
  if (pair.use !== "text" || !pair.textRow) return groups.set(pair.use, []);
  const { anchor, difference, densities } = system.setting;
  const rows = contract.textSizes[`${anchor}/${difference}`];
  for (const density of densities) {
    for (const [size, pixels] of Object.entries(rows[density][pair.textRow])) {
      const use = textUse(pixels, pair.weight!);
      if (!groups.has(use)) groups.set(use, []);
      groups.get(use)!.push(`${density}/${size}`);
    }
  }
  return groups;
}

export type ContrastResult = ContrastCase & ReturnType<typeof contrastPair> & {
  id: string;
  mode: Mode;
  sizes: string[];
};

/** Expand special pairs from the current palette, including rows introduced by the project. */
export function analyzeContrast(system: ResolvedSystem, contract: ContrastContract,
  backdrop: Partial<Record<Mode, ContrastInput>> = {}): ContrastResult[] {
  const results: ContrastResult[] = [];
  const pairs = [...contract.pairs];
  for (const [path, role] of Object.entries(system.semantics.roles)) {
    if (role.light.template === "text/special/{hue}") {
      pairs.push({ part: path, ink: path, surface: path.replace("text/", "background/"), use: "text" });
    }
  }
  for (const pair of pairs) for (const [use, sizes] of uses(pair, contract, system)) for (const mode of MODES) {
    const id = [pair.component ?? "semantic", ...Object.entries(pair.at ?? {}).map(([key, value]) => `${key}=${value}`).sort(),
      pair.part, mode, use].join("|");
    const result = contrastPair(system, mode, {
      foreground: pair.ink, background: pair.surface, use, backdrop: backdrop[mode],
    });
    results.push({ ...pair, ...(pair.at && { at: { ...pair.at } }), use, id, mode, sizes: [...sizes], ...result });
  }
  return results;
}

/** One notification per use. Context and inactive controls never count as violations. */
export function contrastReport(results: ContrastResult[], policy: ContrastPolicy = defaultContrastPolicy) {
  validateContrastPolicy(policy);
  const notices: { id: string; action: "block" | "warn"; checks: ContrastResult["checks"]; ratio: number | null }[] = [];
  for (const result of results) {
    const checks = result.checks.filter(c => policy[c.level] !== "off" && (c.status === "fail" || c.status === "warning"));
    if (!checks.length) continue;
    const block = checks.some(c => c.status === "fail" && policy[c.level] === "block");
    notices.push({ id: result.id, action: block ? "block" : "warn", checks, ratio: result.ratio });
  }
  return { policy: { ...policy }, results, notices, blocked: notices.some(n => n.action === "block") };
}

/** Compare actual failures independently of notification policy. Missing evidence is never a fix. */
export function compareContrast(before: ContrastResult[], after: ContrastResult[]) {
  const prior = new Map(before.map(row => [row.id, row]));
  const changes = [];
  for (const row of after) {
    const previous = prior.get(row.id);
    for (const check of row.checks) {
      const was = previous?.checks.find(c => c.level === check.level);
      const change = check.status === "requires-context" ? "requires-context"
        : check.status === "fail" ? (was?.status === "fail" ? "existing" : "new")
        : was?.status === "fail" && check.status === "pass" ? "fixed" : null;
      if (change) changes.push({ id: row.id, level: check.level, change, before: previous?.ratio ?? null, after: row.ratio });
    }
  }
  return changes;
}
