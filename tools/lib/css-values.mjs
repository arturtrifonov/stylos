export const PREFIX = "--stylos-";

export const FONT_FALLBACKS = new Map([
  ["family/normal", ["system-ui", "sans-serif"]],
  ["family/display", ["system-ui", "sans-serif"]],
  ["family/code", ["ui-monospace", "monospace"]],
]);

/** Emitted as a bare number; everything else numeric takes `px`. */
const UNITLESS = (tokenPath) => tokenPath.startsWith("weight/");

// --- The name rule (SPEC 0007 §2) ------------------------------------------

/**
 * Exactly three substitutions, applied to the whole string: lowercase,
 * `/` -> `-`, ` ` -> `-`. Nothing else is touched, so `_` and digits survive.
 *
 * It is deliberately not reversible — `-` stands for both `/` and a space —
 * which is why the manifest exists.
 */
export function slug(text) {
  return text.toLowerCase().split("/").join("-").split(" ").join("-");
}

/** `property("palette", "light", "indigo/700")` -> `--stylos-palette-light-indigo-700`. */
export function property(...parts) {
  return PREFIX + slug(parts.filter((p) => p !== null && p !== "").join("/"));
}

// --- Values (SPEC 0007 §3) -------------------------------------------------

export function cssColor(hex, alpha = 1) {
  const value = String(hex).toLowerCase();
  if (alpha >= 1) return value;
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(value.slice(i, i + 2), 16));
  return `rgb(${r} ${g} ${b} / ${alpha})`;
}

/**
 * An alpha applied to a reference rather than to a value.
 *
 * `rgb(… / a)` needs the channels, and a reference does not have them here —
 * the whole point of `var(--stylos-slot-primary-700)` is that the channels
 * are decided elsewhere, and by the client after a rebrand. `color-mix`
 * against `transparent` is how an opacity composes over something unknown,
 * so the translucent shadow colours keep their link to the slot.
 */
export function cssTranslucent(reference, alpha) {
  const percent = Number((alpha * 100).toFixed(3));
  return `color-mix(in srgb, ${reference} ${percent}%, transparent)`;
}

export function cssNumber(value, tokenPath) {
  return UNITLESS(tokenPath) ? String(value) : `${value}px`;
}
