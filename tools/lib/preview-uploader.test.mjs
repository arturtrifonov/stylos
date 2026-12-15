import test from "node:test";
import assert from "node:assert/strict";
import { fileURLToPath } from "node:url";
import { loadRegistry } from "./registry.mjs";
import { defaultAssignment, sampleHtml } from "./preview.mjs";

const entries = loadRegistry(fileURLToPath(new URL("../..", import.meta.url)));
const entry = entries.find(item => item.id === "Uploader");

test("the default Uploader previews as a label around a hidden file input, with a link inside the line", () => {
  const html = sampleHtml(entry, defaultAssignment(entry));
  assert.match(html, /^<label class="stylos-uploader" data-state="default" data-validation="off"[^>]* data-has-button="false"/);
  assert.match(html, /<input class="stylos-uploader-input" type="file" multiple>/);
  assert.match(html, /Drag and drop or <span class="stylos-uploader-browse">choose files<\/span>/);
  assert.match(html, /<span class="stylos-uploader-message" data-invalid="false">PNG, JPEG, WebP or GIF<\/span>/);
});

test("with a button, the input leaves the tab order and a Button carries the browse text", () => {
  const html = sampleHtml(entry, { ...defaultAssignment(entry), "has button": true, "drop text": "Drag and drop files here", accept: "image/*", "max count": 1 });
  assert.match(html, /^<div class="stylos-uploader"[^>]* role="group">/);
  assert.match(html, /<input class="stylos-uploader-input" type="file" accept="image\/\*" tabindex="-1" aria-hidden="true">/);
  assert.match(html, /<button[^>]*class="stylos-button stylos-button-outline"[^>]*>choose files<\/button>/);
});

test("a product error replaces the description and marks the zone invalid", () => {
  const html = sampleHtml(entry, { ...defaultAssignment(entry), validation: "error", "error text": "The upload failed." });
  assert.match(html, /data-invalid="true"/);
  assert.match(html, /<span class="stylos-uploader-message" data-invalid="true">The upload failed\.<\/span>/);
  const silent = sampleHtml(entry, { ...defaultAssignment(entry), validation: "error" });
  assert.match(silent, /^<label[^>]* data-invalid="true"/);
  assert.match(silent, /<span class="stylos-uploader-message" data-invalid="false">PNG/, "the description is not an error");
});
