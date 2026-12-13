import test from "node:test";
import assert from "node:assert/strict";
import { fileURLToPath } from "node:url";
import { loadRegistry } from "./registry.mjs";
import { defaultAssignment, sampleHtml } from "./preview.mjs";

const entries = loadRegistry(fileURLToPath(new URL("../..", import.meta.url)));
const entry = entries.find(item => item.id === "Divider");

test("Divider previews as a native rule, horizontal by default", () => {
  const html = sampleHtml(entry, defaultAssignment(entry));
  assert.equal(html, '<hr class="stylos-divider" data-orientation="horizontal">');
});

test("a vertical Divider says so and stands in a row it can fill", () => {
  const html = sampleHtml(entry, { orientation: "vertical" });
  assert.match(html, /^<div style="display:flex;[^"]*">/);
  assert.match(html, /<hr class="stylos-divider" data-orientation="vertical" aria-orientation="vertical">/);
});
