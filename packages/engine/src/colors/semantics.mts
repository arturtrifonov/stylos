import { HUE, MODES, huesOf, validateRoleBinding, validateScaleBinding } from "../colors.mts";
import type { BothModes, ColorDefinition, Mode, ProjectColors } from "../colors.mts";
import { fields } from "../fields.mts";
import type { SystemDefinition } from "../index.mts";

type Pair<T> = Record<Mode, T>;
export interface SemanticRules {
  defaults: Record<string, string>;
  roles: Record<string, { tone: string | null; slot: string | null }>;
  opacity: string[];
  baseTemplates: string[];
  focus: { steps: BothModes; values: BothModes; alpha: number };
}

export interface ResolvedColor {
  ref: string;
  value: string;
  alpha: number;
  binding: string;
  tone: string | null;
  template?: string;
  recorded?: boolean;
}

export const byMode = <T,>(fn: (mode: Mode) => T): Pair<T> => ({ light: fn("light"), dark: fn("dark") });
export const inMode = (selection: string | BothModes, mode: Mode) =>
  typeof selection === "string" ? selection : selection[mode];

export function defaultBindings(snapshot: ColorDefinition, rules: SemanticRules) {
  const inherit = () => byMode(() => "inherit" as const);
  return {
    roles: Object.fromEntries(snapshot.roles.filter(r => !r.generated).map(r => [r.path, inherit()])),
    specialScale: Object.fromEntries(Object.keys(snapshot.specialScale.roles).map(path => [path, inherit()])),
    focus: inherit(),
    opacity: Object.fromEntries(rules.opacity.map(path => [path, inherit()])),
  };
}

function alphaOf(colors: ProjectColors, path: string, mode: Mode, fallback: number) {
  if (!Object.hasOwn(colors.opacity, path)) return fallback;
  const alpha = colors.opacity[path][mode];
  if (alpha === "inherit") return fallback;
  if (!Number.isFinite(alpha) || alpha < 0 || alpha > 1) throw new Error(`Invalid opacity for ${path} (${mode}).`);
  return alpha;
}

/** An explicit palette path remains fixed even when it matches the inherited result. */
function bindingRef(colors: ProjectColors, binding: string, mode: Mode, tone: string | null, original: string) {
  if (binding === "inherit") {
    if (!tone) return original;
    return `palette/${inMode(colors.tones[tone], mode)}/${original.split("/")[2]}`;
  }
  if (tone && typeof binding === "string" && /^tone\/\d+$/.test(binding)) {
    return `palette/${inMode(colors.tones[tone], mode)}/${binding.slice(5)}`;
  }
  return binding;
}

export function resolveSemantics(definition: SystemDefinition, colors: ProjectColors) {
  const { colors: snapshot, rules } = definition;
  const { palette, roles, specialScale, focus, opacity } = colors;
  fields(roles, Object.keys(rules.roles), "colors.roles");
  fields(specialScale, Object.keys(snapshot.specialScale.roles), "colors.specialScale");
  fields(opacity, rules.opacity, "colors.opacity");
  fields(focus, MODES, "colors.focus");
  for (const bindings of [roles, specialScale, opacity]) {
    for (const [path, pair] of Object.entries(bindings)) fields(pair, MODES, path);
  }

  const resolved: Record<string, Pair<ResolvedColor>> = {};
  for (const role of snapshot.roles) {
    if (role.generated) continue;
    const { path } = role;
    const { tone } = rules.roles[path];
    resolved[path] = byMode(mode => {
      const binding = roles[path][mode];
      const ref = bindingRef(colors, binding, mode, tone, role.ref[mode] ?? role.ref.default);
      validateRoleBinding(snapshot, palette, path, mode, ref);
      return { ref, binding, tone: binding.startsWith("palette/") ? null : tone,
        value: palette[ref.slice(8)][mode], alpha: alphaOf(colors, path, mode, role.alpha[mode]) };
    });
  }

  const templates: Record<string, BothModes> = {};
  const hues = huesOf(snapshot, palette);
  for (const [template, source] of Object.entries(snapshot.specialScale.roles)) {
    const tone = rules.baseTemplates.includes(template) ? "base" : null;
    const pair = specialScale[template];
    templates[template] = byMode(mode => {
      const ref = bindingRef(colors, pair[mode], mode, tone, source[mode] ?? source.default);
      validateScaleBinding(snapshot, palette, template, mode, ref);
      return ref;
    });
  }
  // Match the canonical order within each area, with states grouped by hue.
  const groups = new Map<string, string[]>();
  for (const template of Object.keys(templates)) {
    const prefix = template.split(HUE)[0];
    if (!groups.has(prefix)) groups.set(prefix, []);
    groups.get(prefix)!.push(template);
  }
  for (const group of groups.values()) {
    for (const hue of hues) for (const template of group) {
      const pair = specialScale[template];
      const tone = rules.baseTemplates.includes(template) ? "base" : null;
      const path = template.replaceAll(HUE, hue);
      resolved[path] = byMode(mode => {
        const ref = templates[template][mode].replaceAll(HUE, hue);
        const binding = pair[mode];
        return { ref, template, binding, tone: binding.startsWith("palette/") ? null : tone,
          value: palette[ref.slice(8)][mode], alpha: 1 };
      });
    }
  }

  const halo = byMode(mode => {
    const binding = focus[mode];
    const step = rules.focus.steps[mode];
    const source = `palette/${rules.defaults.primary}/${step}`;
    const ref = bindingRef(colors, binding, mode, "primary", source);
    if (typeof ref !== "string" || !ref.startsWith("palette/") || !Object.hasOwn(palette, ref.slice(8))) {
      throw new Error(`Invalid focus binding (${mode}).`);
    }
    const value = palette[ref.slice(8)][mode];
    // The Figma halo has its own recorded colour. Preserve it until its source changes.
    const recorded = binding === "inherit" && ref === source && value === snapshot.palette[source.slice(8)][mode];
    return { ref, binding, tone: binding.startsWith("palette/") ? null : "primary", recorded,
      value: recorded ? rules.focus.values[mode] : value, alpha: alphaOf(colors, "focus/primary", mode, rules.focus.alpha) };
  });
  // Place generated roles after the last authored role in their area.
  const areas = new Map<string, [string, Pair<ResolvedColor>][]>();
  for (const entry of Object.entries(resolved)) {
    const area = entry[0].split("/")[0];
    if (!areas.has(area)) areas.set(area, []);
    areas.get(area)!.push(entry);
  }
  const ordered = Object.fromEntries([...areas.values()].flat());
  return { roles: ordered, specialScale: templates, focus: halo };
}
