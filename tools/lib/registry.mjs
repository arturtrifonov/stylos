// Reads docs/components/registry/**/*.yaml into one shape, for everything that
// needs the component data: the linter and the view builder both load through
// here so they cannot disagree about what an entry is.
//
// The files are in the restricted subset of ./yaml.mjs, which has no
// flow-collection syntax — so an entry with no children omits the key rather
// than writing `children: []`. Absent and empty mean the same thing here, and
// the accessors below flatten that distinction away.
//
// Unknown fields are kept. The registry holds the whole component contract
// (docs/components/registry/README.md) and will grow fields this file has never
// heard of; anything not listed in KNOWN_FIELDS survives in `extra` so the view
// can render it rather than silently drop it.

import { readFileSync, readdirSync } from "node:fs";
import path from "node:path";

import { parse } from "./yaml.mjs";

export const LEVELS = ["primitive", "element", "object", "widget", "layout"];
export const ROLES = ["content", "trigger", "input", "toolbar", "output", "container"];

// The closed vocabularies of the contract, from docs/components/registry/README.md.
// They live here rather than in the linter because the page generator reads
// them too — a glyph per kind, a colour per a11y status — and a second copy
// would be a second thing to update when one of them grows.
export const STATUSES = ["draft", "ready", "deprecated"];
export const PROPERTY_KINDS = ["variant", "text", "string", "number", "boolean", "instance", "slot", "event"];
export const A11Y_STATUSES = ["warning", "fail", "open", "requires"];
export const SIZING_AXES = ["hug", "fixed", "fill"];
export const LINE_HEIGHT_FAMILIES = ["text", "string", "heading", "code"];

// The whole key set of the `motion` block, and it is closed on purpose.
// Shared duration/easing parameters belong to the system's canonical record.
// This block still describes intrinsic animation only: that it loops, which
// property carries it, and its intent. A structured transition/profile record
// remains an open decision in docs/components/registry/README.md; no keys are added here.
export const MOTION_FIELDS = ["drives", "loop", "intent"];

// The two Figma files that hold components, from figma/README.md. A node id
// recorded against any other file is a mistake — Styles and Playground hold no
// components, and the icon kit is external.
export const COMPONENT_FILE_KEYS = new Map([
  ["WUc07ZBtjRvypXtsOlbVut", "Stylos / Components"],
  ["vmR8eiLdeZQuEVXokZK57c", "Stylos / GUI components"],
]);

const KNOWN_FIELDS = new Set([
  "id",
  "name",
  "family",
  "level",
  "role",
  "html",
  "status",
  "version",
  "summary",
  "purpose",
  "use_when",
  "do_not_use_when",
  "children",
  "parents",
  "uses",
  "used_by",
  "flow_behavior",
  "a11y",
  "sizing_model",
  "variants",
  "motion",
  "api",
  "look",
  "limitations",
  "figma_notes",
  "notes",
  "figma",
  "import",
]);

/**
 * `Table Cell Text` → `table-cell-text`, and `Foo / Bar` → `foo/bar`. The same
 * rule the 2026-08-20 import used. No entry carries a `/` since 2026-09-02 —
 * the split remains supported for contract ids, even when multiple Figma
 * sets map to a single frontend contract through explicit figma.sources.
 */
export function slugPath(id) {
  return id
    .split(" / ")
    .map((part) =>
      part
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-+|-+$/g, "")
    )
    .join("/");
}

/** Where this component's registry entry must live, relative to the repository root. */
export function registryPathFor(id) {
  return `docs/components/registry/${slugPath(id)}.yaml`;
}

/**
 * Where this component's generated page lands, relative to build/components/.
 * The path mirrors the registry path, so an id that puts its entry a directory
 * deep puts its page a directory deep too, and a link between two pages is a
 * relative path either side of the same tree.
 *
 * There is no hand-written document to point at any more: the readable page is
 * generated from the entry (docs/components/STANDARD.md).
 */
export function pagePathFor(id) {
  return `${slugPath(id)}.html`;
}

/**
 * Both parts are stored exactly as the address bar gives them, so the link is
 * a concatenation and nothing here converts anything. The URL itself is never
 * stored: it is derivable, and a stored URL rots in a way the parts do not.
 */
export function figmaUrl(figma) {
  if (Array.isArray(figma?.sources)) return figmaUrl(figma.sources[0]);
  if (!figma?.file_key || !figma?.node_id) return null;
  return `https://www.figma.com/design/${figma.file_key}/?node-id=${figma.node_id}`;
}

/**
 * Every authored representation of a contract, including separate treatments.
 * A component recorded as `not_drawn` has none.
 */
export function figmaSources(figma) {
  if (!figma || "not_drawn" in figma) return [];
  return Array.isArray(figma.sources) ? figma.sources : [figma];
}

/** Rank in the composition order primitive → layout, or -1 for an unknown level. */
export function levelRank(level) {
  return LEVELS.indexOf(level);
}

/**
 * The alternatives a `do_not_use_when` entry names, always as a list.
 *
 * `instead` is one id where one component is right and a sequence where a
 * family is — the three Button treatments answer "the control performs an
 * action" together, and picking one of them arbitrarily would make the
 * sentence narrower than the judgement behind it. Absent and null both mean
 * the recorded judgement that nothing else is right, and both give [].
 */
export function insteadIds(avoid) {
  const instead = avoid?.instead;
  if (instead === undefined || instead === null) return [];
  return Array.isArray(instead) ? instead : [instead];
}

function walk(dir) {
  const files = [];
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    // The Airtable CSV that bootstrapped the registry, kept as history.
    if (entry.name === "import-source") continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) files.push(...walk(full));
    else if (entry.name.endsWith(".yaml")) files.push(full);
  }
  return files;
}

function list(map, key) {
  const value = map.get(key);
  if (value === undefined || value === null) return [];
  return Array.isArray(value) ? value : [value];
}

function plain(value) {
  if (value instanceof Map) return Object.fromEntries([...value].map(([k, v]) => [k, plain(v)]));
  if (Array.isArray(value)) return value.map(plain);
  return value;
}

function toEntry(root, file) {
  const relative = path.relative(root, file).split(path.sep).join("/");
  const parsed = parse(readFileSync(file, "utf8"), { filename: relative });
  if (!(parsed instanceof Map)) {
    throw new Error(`${relative}: expected a mapping at the top level`);
  }

  const extra = new Map();
  for (const [key, value] of parsed) {
    if (!KNOWN_FIELDS.has(key)) extra.set(key, plain(value));
  }

  const figma = parsed.get("figma");
  const imported = parsed.get("import");
  const sizingModel = parsed.get("sizing_model");
  const variants = parsed.get("variants");
  const motion = parsed.get("motion");
  const look = parsed.get("look");
  const api = list(parsed, "api").map(plain).map(property => property.kind === "boolean" &&
    ["true", "false"].includes(property.default) ? { ...property, default: property.default === "true" } : property);

  return {
    file: relative,
    id: parsed.get("id") ?? null,
    name: parsed.get("name") ?? parsed.get("id") ?? null,
    family: parsed.get("family") ?? null,
    level: parsed.get("level") ?? null,
    role: parsed.get("role") ?? null,
    html: parsed.get("html") ?? null,
    status: parsed.get("status") ?? null,
    version: parsed.get("version") ?? null,
    summary: parsed.get("summary") ?? null,
    purpose: parsed.get("purpose") ?? null,
    useWhen: list(parsed, "use_when").map(plain),
    doNotUseWhen: list(parsed, "do_not_use_when").map(plain),
    flowBehavior: list(parsed, "flow_behavior"),
    children: list(parsed, "children"),
    parents: list(parsed, "parents"),
    uses: list(parsed, "uses"),
    usedBy: list(parsed, "used_by"),
    a11y: list(parsed, "a11y").map(plain),
    sizingModel: sizingModel instanceof Map ? plain(sizingModel) : null,
    variants: variants instanceof Map ? plain(variants) : null,
    motion: motion instanceof Map ? plain(motion) : null,
    api,
    // A look of another shape is kept, so that the check can name it.
    look: look instanceof Map ? plain(look) : (look ?? null),
    limitations: list(parsed, "limitations"),
    figmaNotes: list(parsed, "figma_notes").map(plain),
    notes: parsed.get("notes") ?? "",
    figma: figma instanceof Map ? plain(figma) : null,
    import: imported instanceof Map ? plain(imported) : null,
    extra: Object.fromEntries(extra),
  };
}

// Allow only member anatomy and dependencies alongside a shared look.
const sharedLooks = new Map([
  ["text field", { family: "Input", local: [] }],
  ["select", { family: "Input", local: ["clear", "list"] }],
  ["button", { family: "Button", local: ["padding", "gap", "text", "text_case"] }],
  ["icon button", { family: "Button", local: [] }],
]);

/**
 * Every registry entry, sorted by id so output does not depend on the order a
 * filesystem happens to return directory entries in. Ties break on the path,
 * which only two files claiming one id can produce — and that is a failure the
 * linter names, so it should name the same file every run.
 */
export function loadRegistry(root) {
  const dir = path.join(root, "docs/components/registry");
  const entries = walk(dir).map(file => toEntry(root, file));
  const families = new Map();
  for (const entry of entries) {
    const look = entry.look;
    if (!look || typeof look !== "object") continue;
    const spec = sharedLooks.get(look.made_as);
    if (!spec && !Object.hasOwn(look, "shared")) continue;
    if (!spec || entry.family !== spec.family || look.shared !== spec.family) {
      throw new Error(`${entry.file}: expected shared family ${spec?.family ?? "for a supported recipe"}`);
    }
    const { shared, marks, ...local } = look;
    if (!families.has(shared)) {
      const filename = path.join(root, `docs/components/families/${shared.toLowerCase()}.yaml`);
      families.set(shared, plain(parse(readFileSync(filename, "utf8"), { filename })).look);
    }
    const common = families.get(shared);
    if (Object.keys(local).some(key => !["made_as", "parts", ...spec.local].includes(key) || Object.hasOwn(common, key)) ||
        (marks !== undefined && (local.made_as !== "select" || !marks || typeof marks !== "object" || Array.isArray(marks) ||
          Object.keys(marks).some(key => !["arrow", "clear"].includes(key)))) ||
        ["made_as", "parts", "clear", "list", "shared"].some(key => Object.hasOwn(common, key)) ||
        ["arrow", "clear"].some(key => Object.hasOwn(common.marks ?? {}, key))) {
      throw new Error(`${entry.file}: ${shared} owns shared measurements, marks and colours`);
    }
    entry.look = { ...structuredClone(common), ...local, ...(marks && { marks: { ...common.marks, ...marks } }) };
  }
  return entries.sort((a, b) => String(a.id).localeCompare(String(b.id)) || a.file.localeCompare(b.file));
}

/** Registry booleans may be quoted; consumers must receive actual booleans. */
export function propertyDefault(property) {
  const value = property.default ?? (property.values ?? [])[0]?.value;
  if (property.kind !== "boolean" || value === undefined) return value;
  if (![true, false, "true", "false"].includes(value)) {
    throw new Error(`api "${property.name}": boolean default is not true or false`);
  }
  return value === true || value === "true";
}

const hasText = (value) => typeof value === "string" && value.trim().length > 0;

/** Missing required contract data under STD-04, independent of representations. */
export function contractGaps(entry) {
  const gaps = [];
  for (const [field, value] of [["level", entry.level], ["role", entry.role],
    ["summary", entry.summary], ["purpose", entry.purpose]]) {
    if (!hasText(value)) gaps.push(field);
  }
  if (!Array.isArray(entry.useWhen) || entry.useWhen.length === 0 || !entry.useWhen.every(hasText)) {
    gaps.push("use_when");
  }
  if (!Array.isArray(entry.doNotUseWhen) || entry.doNotUseWhen.length === 0 ||
      !entry.doNotUseWhen.every((item) => hasText(item?.text))) {
    gaps.push("do_not_use_when");
  }

  const properties = Array.isArray(entry.api) ? entry.api : [];
  for (const [index, property] of properties.entries()) {
    const where = `api "${property?.name ?? index}"`;
    if (!hasText(property?.name)) gaps.push(`${where}.name`);
    if (!PROPERTY_KINDS.includes(property?.kind)) gaps.push(`${where}.kind`);
    if (!hasText(property?.description)) gaps.push(`${where}.description`);
    if (property?.kind === "variant" && (!Array.isArray(property.values) ||
        property.values.length === 0 || !property.values.every((item) => hasText(item?.value)))) {
      gaps.push(`${where}.values`);
    }
    for (const value of Array.isArray(property?.values) ? property.values : []) {
      if (value?.a11y && !hasText(value.rationale)) {
        gaps.push(`${where} value "${value.value}".rationale`);
      }
    }
  }

  const sizing = entry.sizingModel;
  if (!sizing) {
    gaps.push("sizing_model");
  } else {
    for (const axis of ["horizontal", "vertical"]) {
      if (!SIZING_AXES.includes(sizing[axis])) gaps.push(`sizing_model.${axis}`);
      if (typeof sizing.adjustable?.[axis] !== "boolean") gaps.push(`sizing_model.adjustable.${axis}`);
    }
    if (!hasText(sizing.intent)) gaps.push("sizing_model.intent");
    const sizeProperty = properties.find((property) => property?.name === "size" && property.kind === "variant");
    if (sizeProperty) {
      const declared = Array.isArray(sizeProperty.values) ? sizeProperty.values.map((value) => value?.value) : [];
      const rows = Array.isArray(sizing.sizes) ? sizing.sizes.map((row) => row?.size) : [];
      if (declared.length === 0 || declared.length !== rows.length ||
          declared.some((value, index) => value !== rows[index])) {
        gaps.push("sizing_model.sizes");
      }
    }
  }
  return gaps;
}

/** Prose coverage and the Figma link are separate evidence, not completeness. */
export function derive(entry) {
  const properties = Array.isArray(entry.api) ? entry.api : [];
  return {
    documented: Boolean(hasText(entry.summary) && hasText(entry.purpose) &&
      Array.isArray(entry.useWhen) && entry.useWhen.length > 0 && entry.useWhen.every(hasText) &&
      properties.every((property) => hasText(property?.description))),
    linked: figmaSources(entry.figma).length > 0 &&
      figmaSources(entry.figma).every(source => Boolean(source?.file_key && source?.node_id)),
  };
}

export const READINESS = ["complete", "in progress", "not started"];

/** Required contract data only; verification of representations belongs to ready. */
export function readiness(entry) {
  if (contractGaps(entry).length === 0) return "complete";
  if (entry.summary || entry.purpose || entry.useWhen?.length || entry.doNotUseWhen?.length ||
      entry.api?.length || entry.sizingModel) return "in progress";
  return "not started";
}

function orList(names) {
  if (names.length < 2) return names.join("");
  return `${names.slice(0, -1).join(", ")} or ${names[names.length - 1]}`;
}

/**
 * The component's Figma `descriptionMarkdown`: the summary, then both lists in
 * full, composed from fields that already exist rather than read from a field of
 * their own. Its form is set in docs/components/registry/README.md, "The Figma
 * description is derived, never authored". Returns null where any of the three
 * is missing: a part of a description is worse than none.
 */
export function composeFigmaDescription(entry) {
  const { summary, useWhen, doNotUseWhen } = entry;
  if (!summary || !useWhen?.length || !doNotUseWhen?.length || doNotUseWhen.some((item) => !item.text)) return null;

  const avoid = doNotUseWhen.map((item) => {
    const alternatives = insteadIds(item);
    return alternatives.length > 0 ? `${item.text} Use ${orList(alternatives)} instead.` : item.text;
  });
  const list = (title, items) => [`**${title}**`, ...items.map((item) => `- ${item}`)].join("\n");
  return [summary, list("Use when", useWhen), list("Do not use when", avoid)].join("\n\n");
}
