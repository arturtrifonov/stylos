import test from "node:test";
import assert from "node:assert/strict";
import { fileURLToPath } from "node:url";
import { loadRegistry } from "./registry.mjs";
import { defaultAssignment, sampleHtml } from "./preview.mjs";
import { componentCss } from "./component-css.mjs";

const root = fileURLToPath(new URL("../..", import.meta.url));
const entries = loadRegistry(root);
const entry = entries.find(item => item.id === "Mark");

test("Mark previews as a hidden svg in the icon footprint", () => {
  const html = sampleHtml(entry, defaultAssignment(entry));
  assert.match(html, /^<svg class="stylos-icon stylos-mark" data-current-color="false" viewBox="0 0 24 24" aria-hidden="true" focusable="false">/);
  assert.match(html, /<path d="[^"]+"><\/path><\/svg>$/);
});

test("Mark writes the consumer's view box and drawing with its colours", () => {
  const html = sampleHtml(entry, { "view box": "0 0 32 16", "shape slot": '<circle cx="8" cy="8" r="7" fill="#f97316"></circle>' });
  assert.match(html, /viewBox="0 0 32 16"/);
  assert.match(html, /<circle cx="8" cy="8" r="7" fill="#f97316"><\/circle><\/svg>$/);
});

test("Mark's standalone CSS carries the icon footprint and its own fill, not only the Svelte wrapper", () => {
  const css = componentCss(root, "mark");
  assert.match(css, /\.stylos-icon \{[^}]*width: var\(--stylos-icon-footprint/);
  assert.match(css, /\.stylos-icon\.stylos-mark \{[^}]*\bfill: initial;\s*\}/);
});

test("Mark with current color floods the drawing with the text colour", () => {
  const html = sampleHtml(entry, { "current color": true, "shape slot": '<circle cx="8" cy="8" r="7" fill="#f97316"></circle>' });
  assert.match(html, /data-current-color="true"[^>]*style="filter:url\(#stylos-mark-current-color\)"/);
  assert.match(html, /<feFlood flood-color="currentColor">/);
});
