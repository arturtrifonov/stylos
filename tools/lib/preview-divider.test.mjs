import test from "node:test";
import assert from "node:assert/strict";
import { fileURLToPath } from "node:url";
import { loadRegistry } from "./registry.mjs";
import { defaultAssignment, sampleHtml } from "./preview.mjs";

const entries = loadRegistry(fileURLToPath(new URL("../..", import.meta.url)));
const entry = entries.find(item => item.id === "Divider");

test("Divider previews as a decorative span, horizontal by default", () => {
  const html = sampleHtml(entry, defaultAssignment(entry));
  assert.equal(html, '<div style="flex:1;min-inline-size:0"><span class="stylos-divider" data-orientation="horizontal"></span></div>');
});

test("Divider as an hr keeps the native element's semantics", () => {
  assert.match(sampleHtml(entry, { element: "hr" }), /<hr class="stylos-divider" data-orientation="horizontal">/);
  assert.match(sampleHtml(entry, { element: "hr", orientation: "vertical" }),
    /<hr class="stylos-divider" data-orientation="vertical" aria-orientation="vertical">/);
});

test("a vertical Divider stands in a row it can fill", () => {
  const html = sampleHtml(entry, { orientation: "vertical" });
  assert.match(html, /^<div style="display:flex;[^"]*"><span class="stylos-divider" data-orientation="vertical"><\/span>/);
});
