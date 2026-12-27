import type { ProjectConfiguration } from "./index.mts";
import { fields, group } from "./fields.mts";

export type CornerChoice = "inherit" | "scale" | "round";
export interface FamilySetting {
  corners?: CornerChoice;
  shadow?: "inherit" | "off";
}
export type FamilySettings = Record<string, FamilySetting>;

const conditions = ["always", "editable", "clearable", "filled", "empty", "validated", "focused"] as const;
interface Model {
  parts: { id: string; when: typeof conditions[number] }[];
  properties: string[];
  axes: Record<string, { values: string[]; initial: string }>;
}
interface FieldRow {
  state: string;
  validation: string;
  colors: Record<string, string | null>;
  label: { state: string; validation: string };
  sign: string | null;
  shadow: string | null;
}
interface Field {
  borderWidth: string;
  rows: Record<string, FieldRow>;
  onlyIn: Record<string, Record<string, string[]>>;
}
interface Button {
  borderWidth: string;
  focus: { width: string; offset: string; color: string; states: string[] };
  layers: Record<string, number>;
  rows: Record<string, Pick<FieldRow, "colors" | "shadow">>;
}
interface Family {
  button?: Button;
  field?: Field;
  members: Record<string, { name: string; model?: Model }>;
  round?: "object" | "element" | "pill";
  step?: string;
  shadow?: boolean;
  states?: string[];
}
export type Families = Record<string, Family>;

/** Registry IDs and property keys are permanent. Names are presentation only. */
export function indexFamilies(families: Families) {
  if (!group(families)) throw new Error("Missing component families.");
  const owners = new Map<string, string>();
  for (const [family, rule] of Object.entries(families)) {
    if (!family || !group(rule.members) || !Object.keys(rule.members).length ||
      (rule.round !== undefined && !["object", "element", "pill"].includes(rule.round)) ||
      (rule.shadow !== undefined && typeof rule.shadow !== "boolean")) throw new Error(`Invalid family ${family}.`);
    for (const [id, member] of Object.entries(rule.members)) {
      if (!id || owners.has(id) || !member.name) throw new Error(`Invalid or duplicate family member ${id}.`);
      owners.set(id, family);
    }
  }
  for (const rule of Object.values(families)) {
    for (const [id, member] of Object.entries(rule.members)) {
      const model = member.model;
      if (!model) continue;
      if (model.axes.tone) {
        const button = rule.button;
        if (!button?.focus?.states?.length || !model.axes.variant) throw new Error(`Missing button rules in ${id}.`);
        for (const variant of model.axes.variant.values) for (const tone of model.axes.tone.values) {
          for (const state of rule.states ?? []) {
            const key = `${variant}/${tone}/${state}`;
            const row = button.rows?.[key];
            if (!group(row?.colors) || !row.colors.text || !Number.isInteger(button.layers?.[variant])) {
              throw new Error(`Missing button decision in ${id} for ${key}.`);
            }
          }
        }
      }
      if (model.axes.validation) {
        const field = rule.field;
        if (!field || !field.onlyIn?.editable?.state || model.parts.some(p => p.when !== "always" && !field.onlyIn[p.when])) {
          throw new Error(`Invalid parts or field rules in ${id}.`);
        }
        for (const state of rule.states ?? []) {
          const editable = field.onlyIn.editable.state.includes(state);
          for (const validation of editable ? model.axes.validation.values : ["off"]) {
            const row = field.rows?.[`${state}/${validation}`];
            if (row?.state !== state || row.validation !== validation || !group(row.colors) || !group(row.label)) {
              throw new Error(`Missing field decision in ${id} for ${state}/${validation}.`);
            }
          }
        }
      }
      if (!rule.states?.length || rule.states[0] !== "default" || new Set(rule.states).size !== rule.states.length ||
        model.parts.some(part => !conditions.includes(part.when)) ||
        [model.parts.map(p => p.id), model.properties].some(keys => keys.some(k => !k) || new Set(keys).size !== keys.length) ||
        Object.entries(model.axes).some(([key, axis]) => !model.properties.includes(key) ||
          !axis.values.includes(axis.initial) || new Set(axis.values).size !== axis.values.length)) {
        throw new Error(`Invalid parts, properties or states in ${id}.`);
      }
    }
  }
  return owners;
}

export function resolveFamilies(families: Families, settings: FamilySettings = {}, round = false) {
  fields(settings, [], "families", Object.keys(families));
  for (const [id, value] of Object.entries(settings)) {
    const family = families[id];
    const keys = [...(family.round ? ["corners"] : []), ...(family.shadow ? ["shadow"] : [])];
    if (!keys.length) throw new Error(`Family ${id} has no settings.`);
    fields(value, [], `families.${id}`, keys);
  }
  return Object.fromEntries(Object.entries(families).filter(([, f]) => f.round || f.shadow).map(([id, family]) => {
    const { corners = "inherit", shadow = "inherit" } = settings[id] ?? {};
    if (!["inherit", "scale", "round"].includes(corners) || !["inherit", "off"].includes(shadow)) {
      throw new Error(`Invalid setting for families.${id}.`);
    }
    const selected = corners === "round" || (corners === "inherit" && round);
    const target = family.round === "pill" ? "radius/round" : `${family.round}/round`;
    return [id, {
      ...(family.round && { corners, roundSource: target, radius: selected ? target : `radius/${family.step}` }),
      ...(family.shadow && { shadow }),
    }] as const;
  }));
}

export type ResolvedFamilies = ReturnType<typeof resolveFamilies>;

export interface ComponentState {
  states?: string[];
  axes?: Record<string, string>;
  filled?: boolean;
  clearable?: boolean;
  focused?: boolean;
}

export function normalShadow(shadow: string | null, setting?: FamilySetting["shadow"]) {
  return setting === "off" && shadow?.startsWith("elevation/") ? null : shadow;
}

/** One requested visual combination. No DOM events, node IDs or Cartesian product. */
export function describeComponent(families: Families, owners: Map<string, string>, id: string, input: ComponentState = {}, settings?: ResolvedFamilies) {
  const family = owners.get(id);
  if (!family) throw new Error(`Unknown component ${id}.`);
  const { members, states, field, button } = families[family];
  const { name, model } = members[id];
  if (!model || !states) throw new Error(`No state model for ${id}.`);
  const clear = model.parts.some(p => p.when === "clearable");
  const flags = field ? ["filled", ...(clear ? ["clearable"] : [])] : ["focused"];
  fields(input, [], id, ["states", "axes", ...flags]);
  const { states: active = [], axes = {} } = input;
  fields(axes, [], `${id}.axes`, Object.keys(model.axes));
  if (!Array.isArray(active) || active.some(s => !states.includes(s)) ||
    Object.entries(input).some(([k, v]) => flags.includes(k) && typeof v !== "boolean")) {
    throw new Error(`Invalid state for ${id}.`);
  }
  const state = states.filter(s => active.includes(s)).at(-1) ?? "default";
  const editable = field ? field.onlyIn.editable.state.includes(state) : state !== "disabled";
  const values: Record<string, string> = { state };
  for (const [key, axis] of Object.entries(model.axes)) {
    const value = Object.hasOwn(axes, key) ? axes[key] : axis.initial;
    if (!axis.values.includes(value)) throw new Error(`Unknown ${id}.${key} value.`);
    values[key] = key === "validation" && !editable ? "off" : value;
  }
  if (field) values["is filled"] = String(input.filled ?? false);
  // Optional slots remain available even if a particular instance leaves them empty.
  const parts = model.parts.filter(({ when }) => {
    if (when === "always") return true;
    if (when === "focused") return button?.focus.states.includes(state) && input.focused;
    if (!field || (when === "clearable" && !input.clearable)) return false;
    return Object.entries(field.onlyIn[when]).every(([axis, choices]) => choices.includes(values[axis]));
  }).map(part => part.id);
  const appearance = field ? structuredClone(field.rows[`${state}/${values.validation}`])
    : button && structuredClone(button.rows[`${values.variant}/${values.tone}/${state}`]);
  if (appearance) appearance.shadow = normalShadow(appearance.shadow, settings?.[family]?.shadow);
  const variant = JSON.stringify([id, Object.keys(values).sort().map(key => [key, values[key]])]);
  return { family, id, name, variant, axes: values, parts, properties: [...model.properties], ...(appearance && { appearance }) };
}

// Frozen membership of the old override surface. New siblings (e.g. Text Area)
// never had a choice to reconcile. Even a matching pin differs from inheritance.
const previous = { Button: ["Button", "Button Icon"], Input: ["Input Text", "Select"], Tag: ["Tag"] };
export type PreviousConfiguration = Omit<ProjectConfiguration, "families" | "corners"> & {
  corners?: ProjectConfiguration["corners"] & { overrides?: Record<string, CornerChoice> };
};

export function migrateFamilies(input: PreviousConfiguration, choices: Record<string, CornerChoice> = {}) {
  fields(input, ["scale", "density", "colors"], "configuration", ["corners"]);
  const configuration: ProjectConfiguration = structuredClone(input);
  const families: FamilySettings = {};
  const old = input.corners === undefined ? {} : input.corners;
  fields(old, [], "corners", ["scale", "round", "overrides"]);
  const { overrides = {}, ...corners } = old;
  fields(overrides, [], "corners.overrides", Object.values(previous).flat());
  if (Object.values(overrides).some(v => !["inherit", "round", "scale"].includes(v))) throw new Error("Invalid old corner choice.");
  const conflicts: string[] = [];
  const unresolved: string[] = [];
  for (const [family, members] of Object.entries(previous)) {
    const values = members.map(id => overrides[id] ?? "inherit");
    let choice = values[0];
    if (new Set(values).size > 1) {
      conflicts.push(family);
      if (!Object.hasOwn(choices, family)) {
        unresolved.push(`${family} (${members.map((id, i) => `${id}=${values[i]}`).join(", ")}). Choose ${family}=inherit|scale|round`);
        continue;
      }
      choice = choices[family];
    }
    if (choice !== "inherit") families[family] = { corners: choice };
  }
  if (unresolved.length) throw new Error(`Conflicting corner choices: ${unresolved.join(". ")}`);
  fields(choices, [], "resolutions", conflicts);
  if (input.corners !== undefined) configuration.corners = corners;
  if (Object.keys(families).length) configuration.families = families;
  return { configuration, resolutions: { ...choices } };
}
