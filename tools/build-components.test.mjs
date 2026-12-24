import test from "node:test";
import assert from "node:assert/strict";

import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { createRawSnippet } from "svelte";
import { compile } from "svelte/compiler";
import { render } from "svelte/server";

import { buildComponents, renderComponent, renderCss } from "./build-components.mjs";
import { colorAt, readVocabulary, valuesOf } from "./lib/look.mjs";
import { loadRegistry } from "./lib/registry.mjs";

const root = path.resolve(fileURLToPath(new URL("..", import.meta.url)));
const read = (file) => readFileSync(path.join(root, file), "utf8");
const button = loadRegistry(root).find(({ id }) => id === "Button");
const [variants, tones, sizes] = ["variant", "tone", "size"].map((name) => valuesOf(button, name));

// While the package has its own Button, the made one is held against it. The computed
// styles were compared in a browser; here are the parts that a change can break without one.

/** What each selector of a sheet declares, later rules over earlier ones. */
function declarations(css) {
  const found = new Map();
  for (const [, selectors, body] of css.replaceAll(/\/\*[\s\S]*?\*\/|@import [^;]+;/g, "").matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
    for (const selector of selectors.split(",\n").map((item) => item.trim())) {
      const own = found.get(selector) ?? found.set(selector, {}).get(selector);
      for (const [, name, value] of body.matchAll(/([\w-]+):\s*([^;]+);/g)) own[name] = value;
    }
  }
  return found;
}

test("every colour of Button is the one that the package has today", () => {
  const sheet = declarations(read("packages/ui/src/components/button/button.css"));
  const shared = read("packages/ui/src/behaviors/button.css");
  const name = (value) => (value === "transparent" ? null : value);
  const token = (color) => (color ? `var(--stylos-color-${color.replaceAll("/", "-")})` : null);
  let compared = 0;
  for (const variant of variants) for (const tone of tones) {
    const own = { ...sheet.get(`.stylos-button-${variant}`), ...sheet.get(`.stylos-button-${variant}[data-tone="${tone}"]`) };
    const made = (place, state) => token(colorAt(button.look, place, { variant, tone, state }));
    for (const state of ["default", "hover", "active", "disabled"]) {
      assert.equal(made("fill", state), name(own[`--_stylos-button-${state}`]), `fill of ${variant}, ${tone}, ${state}`);
      compared++;
    }
    assert.equal(made("text", "default"), own["--_stylos-button-foreground"], `text of ${variant}, ${tone}`);
    assert.equal(made("border", "default"), own["--_stylos-button-border"] ?? null, `border of ${variant}, ${tone}`);
    const off = sheet.get(`.stylos-button-${variant}:disabled`)?.["--_stylos-button-border"] ?? null;
    assert.equal(made("border", "disabled"), off, `border of ${variant}, ${tone}, disabled`);
    assert.ok(shared.includes(`  color: ${made("text", "disabled")};`), `text of ${variant}, ${tone}, disabled`);
    for (const state of ["hover", "active"]) for (const place of ["text", "border"]) {
      assert.equal(made(place, state), made(place, "default"), `${place} of ${variant}, ${tone} stays the same in ${state}`);
    }
  }
  assert.equal(compared, 60);
});

test("the styles use the rows of a size, and no variable without a source", () => {
  const css = renderCss(button);
  const set = new Set([...css.matchAll(/(--[\w-]+):/g)].map(([, name]) => name));
  const used = new Set([...css.matchAll(/var\((--[\w-]+)\)/g)].map(([, name]) => name));
  const tokens = [...used].filter((name) => !set.has(name));
  // Rows, which tokens.css does not have yet.
  assert.deepEqual(tokens.filter((name) => /^--stylos-(object|gap)-/.test(name)).sort(), [
    "--stylos-gap-icon-and-text", "--stylos-object-height", "--stylos-object-icon",
    "--stylos-object-padding-1600", "--stylos-object-text-1100",
  ]);
  const today = read("packages/ui/src/behaviors/button.css") + read("packages/ui/src/components/button/button.css");
  for (const name of tokens.filter((token) => !/^--stylos-(object|gap)-/.test(token))) {
    assert.ok(today.includes(`var(${name})`), `${name} is not a variable that Button uses today`);
  }
  assert.doesNotMatch(css, /undefined|null|NaN/);
});

test("a colour that only hover changes does not stay when the button is pressed", () => {
  const entry = structuredClone(button);
  entry.look.except.push({ variant: "base", state: "hover", text: "text/primary" });
  const sheet = declarations(renderCss(entry));
  const now = "--_stylos-button-text-color-now";
  const own = sheet.get('.stylos-button-base[data-tone="danger"]');
  assert.equal(sheet.get(".stylos-button:enabled:hover")[now], "var(--_stylos-button-text-color-hover)");
  assert.equal(own["--_stylos-button-text-color-hover"], "var(--stylos-color-text-primary)");
  assert.equal(sheet.get(".stylos-button:enabled:active")[now], "var(--_stylos-button-text-color-active)");
  assert.equal(own["--_stylos-button-text-color-active"], "var(--stylos-color-text-inverted)");
});

test("Button is written the same as the one in the package, in every variant", async () => {
  mkdirSync(path.join(root, "build"), { recursive: true });
  // Inside the repository, so that a module written there finds Svelte.
  const out = mkdtempSync(path.join(root, "build/generated-test-"));
  /** The component as a module for the server. The styles are no part of its markup. */
  const load = async (file, name) => {
    const { js } = compile(readFileSync(file, "utf8"), { generate: "server", filename: file });
    const module = path.join(out, `${name}.mjs`);
    writeFileSync(module, js.code.replace(/^import ['"].*\.css['"];$/m, ""));
    return (await import(pathToFileURL(module))).default;
  };
  try {
    assert.deepEqual(buildComponents(root, path.join(out, "made")), ["Button"]);
    const made = await load(path.join(out, "made/button/Button.svelte"), "made");
    const today = await load(path.join(root, "packages/ui/src/components/button/Button.svelte"), "today");
    const icon = createRawSnippet(() => ({ render: () => "<svg></svg>" }));
    // Svelte leaves its own marks in comments, and the order of attributes means nothing.
    const plain = (component, props) => render(component, { props }).body.replaceAll(/<!--.*?-->/g, "")
      .replace(/<button ([^>]*)>/, (_, list) => `<button ${list.match(/[\w-]+(="[^"]*")?/g).sort().join(" ")}>`);

    let compared = 0;
    const same = (props) => { assert.equal(plain(made, props), plain(today, props)); compared++; };
    same({});
    for (const variant of variants) for (const tone of tones) for (const size of sizes) for (const state of ["default", "disabled"]) {
      for (const [hasLeadingIcon, hasTrailingIcon] of [[false, false], [true, false], [false, true], [true, true]]) {
        same({ variant, tone, size, state, hasLeadingIcon, hasTrailingIcon, leadingIcon: icon, trailingIcon: icon, labelText: "Save <file>" });
      }
    }
    same({ type: "submit", id: "save", name: "action", value: "save", form: "edit", descriptionIds: "hint", hasLeadingIcon: true });
    assert.equal(compared, 602);
    assert.match(plain(made, { hasLeadingIcon: true, leadingIcon: icon }), /data-leading-icon.*<svg>/s, "the icon is drawn");
  } finally {
    rmSync(out, { recursive: true, force: true });
  }
});

test("a contract that does not say enough is refused, and nothing is written", () => {
  const vocabulary = readVocabulary(root);
  const wrong = structuredClone(button);
  wrong.look.padding = "20px";
  assert.throws(() => renderComponent(wrong, vocabulary), /look\.padding points to "20px"/);

  const more = structuredClone(button);
  more.api.push({ name: "is wide", kind: "boolean", default: false });
  assert.throws(() => renderComponent(more, vocabulary), /"button" does not know what to do with is wide/);
});
