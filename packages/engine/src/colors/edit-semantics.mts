import { MODES } from "../colors.mts";
import type { BothModes, Mode } from "../colors.mts";
import { fields } from "../fields.mts";
import type { ProjectConfiguration, SystemDefinition } from "../index.mts";
import { byMode, inMode } from "./semantics.mts";
import type { resolveSemantics } from "./semantics.mts";
import { stepOf } from "./ramps.mts";

type Targets = { paths: string[] };
export type SemanticEdit = { modes: Mode[] } & (
  | { kind: "tone"; tone: string; hue: string }
  | (Targets & { kind: "bind"; binding: string })
  | (Targets & { kind: "reset" })
  | (Targets & { kind: "opacity"; value: number | "inherit" })
  | (Targets & { kind: "shift"; direction: "lighter" | "darker"; count: number; includeOverrides?: boolean })
  | { kind: "copySteps"; from: string; to: string; includeOverrides?: boolean }
);

function list(values: string[], label: string) {
  if (!Array.isArray(values) || !values.length || new Set(values).size !== values.length ||
      ![...values].every(value => typeof value === "string")) throw new Error(`Invalid semantic ${label}.`);
}

/** Read all source steps before editing. A group never implicitly releases a fixed binding. */
export function applySemanticEdit(definition: SystemDefinition, configuration: ProjectConfiguration,
  resolved: ReturnType<typeof resolveSemantics>, edit: SemanticEdit) {
  const { rules } = definition;
  const next = structuredClone(configuration);
  const { tones, roles, specialScale, focus, opacity } = next.colors;
  const common = ["kind", "modes"];
  list(edit?.modes, "modes");
  if (edit.modes.some(mode => !MODES.includes(mode))) throw new Error("Unknown semantic mode.");
  if ("includeOverrides" in edit && typeof edit.includeOverrides !== "boolean") {
    throw new Error("Expected a boolean for includeOverrides.");
  }
  const skipped: string[] = [];
  if (edit.kind === "tone") {
    fields(edit, [...common, "tone", "hue"], "edit");
    if (typeof edit.tone !== "string" || !Object.hasOwn(tones, edit.tone) || typeof edit.hue !== "string") {
      throw new Error("Unknown tone or hue.");
    }
    const pair = byMode(mode => edit.modes.includes(mode) ? edit.hue : inMode(tones[edit.tone], mode));
    tones[edit.tone] = pair.light === pair.dark ? pair.light : pair;
  } else if (edit.kind === "copySteps") {
    fields(edit, [...common, "from", "to"], "edit", ["includeOverrides"]);
    if (!definition.tones.includes(edit.from) || !definition.tones.includes(edit.to)) throw new Error("Unknown tone.");
    const sources = new Map(Object.entries(rules.roles).filter(([, rule]) => rule.tone === edit.from && rule.slot)
      .map(([path, rule]) => [rule.slot, path]));
    for (const [path, rule] of Object.entries(rules.roles)) {
      if (rule.tone !== edit.to || !rule.slot) continue;
      const source = sources.get(rule.slot);
      if (!source) continue;
      for (const mode of edit.modes) {
        const step = stepOf(resolved.roles[source][mode].ref.slice(8));
        if (!Number.isFinite(step) || (roles[path][mode] !== "inherit" && edit.includeOverrides !== true)) {
          skipped.push(`${mode}:${path}`);
        } else roles[path][mode] = `tone/${step}`;
      }
    }
  } else {
    const names = [...common, "paths"];
    switch (edit.kind) {
      case "bind":
        fields(edit, [...names, "binding"], "edit");
        if (edit.binding === "inherit") throw new Error("Use reset to restore inheritance.");
        break;
      case "reset": fields(edit, names, "edit"); break;
      case "opacity": fields(edit, [...names, "value"], "edit"); break;
      case "shift":
        fields(edit, [...names, "direction", "count"], "edit", ["includeOverrides"]);
        if (!["lighter", "darker"].includes(edit.direction) || !Number.isSafeInteger(edit.count) || edit.count < 1) {
          throw new Error("Invalid step shift.");
        }
        break;
      default: throw new Error("Unknown semantic operation.");
    }
    list(edit.paths, "paths");
    const steps = [...new Set(Object.keys(next.colors.palette).map(stepOf).filter(Number.isFinite))].sort((a, b) => a - b);
    for (const path of edit.paths) for (const mode of edit.modes) {
      if (edit.kind === "opacity") {
        if (!Object.hasOwn(opacity, path)) throw new Error(`Opacity is fixed for ${path}.`);
        opacity[path][mode] = edit.value;
        continue;
      }
      const halo = path === "focus/primary";
      const template = Object.hasOwn(specialScale, path);
      if (!halo && !template && !Object.hasOwn(roles, path)) throw new Error(`Unknown editable role: ${path}.`);
      const pair: BothModes = halo ? focus : template ? specialScale[path] : roles[path];
      if (edit.kind === "reset") {
        pair[mode] = "inherit";
        if (Object.hasOwn(opacity, path)) opacity[path][mode] = "inherit";
      } else if (edit.kind === "bind") {
        pair[mode] = edit.binding;
      } else {
        const ref = halo ? resolved.focus[mode].ref : template ? resolved.specialScale[path][mode] : resolved.roles[path][mode].ref;
        const index = steps.indexOf(stepOf(ref.slice(8)));
        if (index < 0 || (pair[mode] !== "inherit" && edit.includeOverrides !== true)) {
          skipped.push(`${mode}:${path}`);
          continue;
        }
        const sign = (edit.direction === "lighter") === (mode === "dark") ? 1 : -1;
        const step = steps[index + sign * edit.count];
        if (!step) throw new Error(`Shift exceeds the palette at ${path} (${mode}).`);
        const fixed = pair[mode].startsWith("palette/") || (template && !rules.baseTemplates.includes(path)) ||
          (!template && !halo && !rules.roles[path].tone);
        pair[mode] = fixed ? ref.replace(/\d+$/, String(step)) : `tone/${step}`;
      }
    }
  }
  return { configuration: next, skipped };
}
