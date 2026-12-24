import test from "node:test";
import assert from "node:assert/strict";

import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { createRawSnippet } from "svelte";
import { compile } from "svelte/compiler";
import { render } from "svelte/server";

import { buildComponents, renderComponent, renderCss } from "./build-components.mjs";
import { pascalName } from "./build-ui-types.mjs";
import { colorAt, readVocabulary, valuesOf } from "./lib/look.mjs";
import { loadRegistry, slugPath } from "./lib/registry.mjs";

const root = path.resolve(fileURLToPath(new URL("..", import.meta.url)));
const read = (file) => readFileSync(path.join(root, file), "utf8");
const [button, label, field] = ["Button", "Label", "Input Text"].map((id) => loadRegistry(root).find((entry) => entry.id === id));
const [variants, tones, sizes] = ["variant", "tone", "size"].map((name) => valuesOf(button, name));

// While the package has its own components, the made ones are held against them. The
// computed styles were compared in a browser; here are the parts that a change can break
// without one.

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
  const source = "packages/ui/src";
  for (const [entry, rows, today] of [
    [button, ["gap-icon-and-text", "object-height", "object-icon", "object-padding-1600", "object-text-1100"],
      ["behaviors/button.css", "components/button/button.css"]],
    [label, ["gap-text-lines", "object-text-1000", "object-text-800"], ["components/label/label.css"]],
    [field, ["gap-icon-and-text", "gap-label-and-field", "object-height", "object-icon", "object-icon-secondary", "object-padding-1000",
      "object-text-1000", "object-text-800", "space-100"],
      ["behaviors/field.css", "behaviors/compact-field.css", "components/input-text/input-text.css"]],
  ]) {
    const css = renderCss(entry);
    const set = new Set([...css.matchAll(/(--[\w-]+):/g)].map(([, name]) => name));
    const used = new Set([...css.matchAll(/var\((--[\w-]+)[,)]/g)].map(([, name]) => name));
    const tokens = [...used].filter((name) => !set.has(name));
    // Rows and steps, which tokens.css does not have yet.
    const isRow = (name) => /^--stylos-(object|gap|space)-/.test(name);
    assert.deepEqual(tokens.filter(isRow).sort(), rows.map((name) => `--stylos-${name}`), entry.id);
    const sheets = today.map((file) => read(`${source}/${file}`)).join("");
    for (const name of tokens.filter((token) => !isRow(token))) {
      assert.ok(sheets.includes(`var(${name})`), `${name} is not a variable that ${entry.id} uses today`);
    }
    assert.doesNotMatch(css, /undefined|null|NaN/);
  }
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

test("a stronger state answers what a weaker one changes for one result of a check", () => {
  const entry = structuredClone(field);
  // Only a hovered field with an error differs, so a focused one has to say its colour again.
  entry.look.except.push({ state: "hover", validation: "error", border: "border/danger" });
  const sheet = declarations(renderCss(entry));
  const own = "--_stylos-input-text-border-color";
  const at = (state, check = "") => sheet.get(`.stylos-input-text${check}:has(> .stylos-input-text-field > input${state})`)?.[own];
  const error = '[data-validation="error"]';
  const open = ":enabled:not([readonly])";
  assert.equal(at(`${open}:hover`), "var(--stylos-color-border-primary)");
  assert.equal(at(`${open}:hover`, error), "var(--stylos-color-border-danger)");
  assert.equal(at(`${open}:focus`, error), "var(--stylos-color-border-primary)", "a field that is hovered and focused");
  assert.equal(at("[readonly]", error), "var(--stylos-color-border-secondary)");
});

test("a mark without a colour is not drawn", () => {
  const hidden = (entry) => [...declarations(renderCss(entry))].filter(([, { display }]) => display === "none").map(([selector]) => selector);
  assert.deepEqual(hidden(label), ['.stylos-label[data-state="disabled"] > span[aria-hidden]']);
  const entry = structuredClone(label);
  entry.look.except.push({ state: "default", validation: "success", marker: null });
  assert.deepEqual(hidden(entry), ['.stylos-label[data-validation="success"] > span[aria-hidden]', ...hidden(label)]);
});

test("the made components are written the same as the ones in the package", async () => {
  mkdirSync(path.join(root, "build"), { recursive: true });
  // Inside the repository, so that a module written there finds Svelte.
  const out = mkdtempSync(path.join(root, "build/generated-test-"));
  /**
   * The component as a module for the server. The styles are no part of its markup, and
   * `inner` are the modules that stand for the other files that it imports.
   */
  const load = async (source, name, inner = {}) => {
    const { js } = compile(source, { generate: "server", filename: `${name}.svelte` });
    const module = path.join(out, `${name}.mjs`);
    writeFileSync(module, js.code.replaceAll(/^import ['"].*\.css['"];$/gm, "")
      .replaceAll(/from ['"]\.\.\/.*\/([\w-]+)\.(?:svelte|ts)['"]/g, (_, file) => `from "./${inner[file]}.mjs"`));
    return (await import(pathToFileURL(module))).default;
  };
  // Svelte leaves its own marks in comments, and the order of attributes means nothing.
  const plain = (component, props) => render(component, { props }).body.replaceAll(/<!--.*?-->/g, "").replaceAll(/>\s+(?=<)/g, ">")
    .replaceAll(/<([a-z]+) ([^>]*)>/g, (_, tag, list) => `<${tag} ${list.match(/[\w-]+(="[^"]*")?/g).sort().join(" ")}>`).trim();
  /** Both components, and a check that they write the same. */
  const pair = async (id, inner) => {
    const [dir, file] = [slugPath(id), pascalName(id)];
    const [made, today] = [await load(readFileSync(path.join(out, "made", dir, `${file}.svelte`), "utf8"), `made-${dir}`, inner("made")),
      await load(read(`packages/ui/src/components/${dir}/${file}.svelte`), `today-${dir}`, inner("today"))];
    let compared = 0;
    return { made, count: () => compared, same(props) { assert.equal(plain(made, props), plain(today, props)); compared++; } };
  };
  try {
    assert.deepEqual(buildComponents(root, path.join(out, "made")), ["Button", "Input Text", "Label"]);
    const icon = createRawSnippet(() => ({ render: () => "<svg></svg>" }));

    const buttons = await pair("Button", () => ({}));
    buttons.same({});
    for (const variant of variants) for (const tone of tones) for (const size of sizes) for (const state of ["default", "disabled"]) {
      for (const [hasLeadingIcon, hasTrailingIcon] of [[false, false], [true, false], [false, true], [true, true]]) {
        buttons.same({ variant, tone, size, state, hasLeadingIcon, hasTrailingIcon, leadingIcon: icon, trailingIcon: icon, labelText: "Save <file>" });
      }
    }
    buttons.same({ type: "submit", id: "save", name: "action", value: "save", form: "edit", descriptionIds: "hint", hasLeadingIcon: true });
    assert.equal(buttons.count(), 602);
    assert.match(plain(buttons.made, { hasLeadingIcon: true, leadingIcon: icon }), /data-leading-icon.*<svg>/s, "the icon is drawn");

    const checks = valuesOf(label, "validation");
    const yes = [false, true];
    const labels = await pair("Label", () => ({}));
    labels.same({});
    for (const size of sizes) for (const state of ["default", "disabled"]) for (const validation of checks) {
      for (const isRequired of yes) for (const hasAdditionalText of yes) for (const labelTextId of [undefined, "name"]) {
        labels.same({ size, state, validation, isRequired, hasAdditionalText, labelTextId, labelText: "Name", additionalText: "As in <the> copy", htmlFor: "a", additionalTextId: "b" });
      }
    }
    assert.equal(labels.count(), 321);

    // The drawing of a mark has its own tests, and nothing is measured on a server.
    await load("<script>let { name } = $props();</script><i data-name={name}></i>", "icon");
    writeFileSync(path.join(out, "measure.mjs"), "export const inputTextBehavior = () => {};\n");
    const fields = await pair("Input Text", (side) => ({ Label: `${side}-label`, Icon: "icon", "input-text": "measure" }));
    fields.same({});
    let at = 0;
    for (const state of ["default", "read only", "disabled"]) for (const validation of checks) for (const value of ["", "Contract 14"]) {
      for (const hasLeadingIcon of yes) for (const hasTrailingIcon of yes) for (const hasSuffixText of yes) for (const hasLabel of yes) {
        at++;
        fields.same({
          size: sizes[at % 5], state, validation, value, hasLeadingIcon, hasTrailingIcon, hasSuffixText, hasLabel, leadingIcon: icon, trailingIcon: icon,
          hasPlaceholder: at % 3 > 0, hasAdditionalText: at % 5 > 2, isRequired: at % 4 === 1, type: ["text", "email"][at % 2], suffixText: at % 7 ? "mm" : "",
          id: at % 3 ? `field-${at}` : undefined, descriptionIds: at % 6 ? undefined : "hint", accessibleName: "Contract", labelIds: at % 8 ? undefined : "head", name: "n", form: "f",
        });
      }
    }
    assert.equal(fields.count(), 385);
    const error = plain(fields.made, { validation: "error", hasTrailingIcon: true, trailingIcon: icon });
    assert.match(error, /aria-invalid="true".*<i data-name="error">.*<svg>/s, "the mark and the icon are drawn");

    const bare = structuredClone(field);
    delete bare.look.marks.error;
    const svelte = renderComponent(bare, readVocabulary(root)).get("InputText.svelte");
    const quiet = await load(svelte, "bare", { Label: "made-label", Icon: "icon", "input-text": "measure" });
    const marked = (validation) => /stylos-input-text-validation/.test(plain(quiet, { validation }));
    assert.deepEqual(["error", "warning", "off"].map(marked), [false, true, false], "a result without an icon has no mark");
    assert.match(plain(quiet, { validation: "error" }), /aria-invalid="true"/, "and is still told");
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

  const mute = structuredClone(label);
  mute.api = mute.api.filter(({ name }) => name !== "html for");
  assert.throws(() => renderComponent(mute, vocabulary), /"label" needs html for in api/);

  const mixed = structuredClone(field);
  mixed.look.parts = ["value", "leading icon", "suffix text", "validation", "trailing icon"];
  assert.throws(() => renderComponent(mixed, vocabulary), /"text field" takes one icon before the value/);

  const stuck = structuredClone(field);
  delete stuck.api.find(({ name }) => name === "has suffix text").controls;
  assert.throws(() => renderComponent(stuck, vocabulary), /"text field" needs a boolean property that shows suffix text/);
});
