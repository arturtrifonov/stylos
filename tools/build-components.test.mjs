import test from "node:test";
import assert from "node:assert/strict";

import { mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { createRawSnippet } from "svelte";
import { compile } from "svelte/compiler";
import { render } from "svelte/server";

import { buildComponents, madeComponents, renderComponent, renderCss } from "./build-components.mjs";
import { COMPONENTS_DIR, pascalName } from "./build-ui-types.mjs";
import { componentCss } from "./lib/component-css.mjs";
import { colorAt, readVocabulary, valuesOf } from "./lib/look.mjs";
import { loadRegistry, slugPath } from "./lib/registry.mjs";

const root = path.resolve(fileURLToPath(new URL("..", import.meta.url)));
const read = (file) => readFileSync(path.join(root, file), "utf8");
const entries = loadRegistry(root);
const [button, small, label, field, select, option, list] = ["Button", "Button Inner", "Label", "Input Text", "Select", "Dropdown Item Default", "Dropdown"].map((id) => entries.find((entry) => entry.id === id));
const [variants, tones, sizes] = ["variant", "tone", "size"].map((name) => valuesOf(button, name));

/** What each selector of a sheet declares, later rules over earlier ones. What a certain device asks for is left out. */
function declarations(css) {
  const found = new Map();
  for (const [, selectors, body] of css.replaceAll(/\/\*[\s\S]*?\*\/|@import [^;]+;|@media [^{]+\{(?:[^{}]+\{[^{}]*\})*\s*\}/g, "").matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
    for (const selector of selectors.split(",\n").map((item) => item.trim())) {
      const own = found.get(selector) ?? found.set(selector, {}).get(selector);
      for (const [, name, value] of body.matchAll(/([\w-]+):\s*([^;]+);/g)) own[name] = value;
    }
  }
  return found;
}

test("the styles use the rows of a size", () => {
  for (const [entry, rows] of [
    [button, ["gap-icon-and-text", "object-height", "object-icon", "object-padding-1600", "object-text-1100"]],
    [label, ["gap-text-lines", "object-text-1000", "object-text-800"]],
    [field, ["gap-icon-and-text", "gap-label-and-field", "object-height", "object-icon", "object-icon-secondary", "object-padding-1000",
      "object-text-1000", "object-text-800", "space-100"]],
    [small, ["object-height"]],
    [select, ["gap-icon-and-text", "gap-label-and-field", "object-height", "object-icon", "object-icon-secondary", "object-padding-1000",
      "object-text-1000", "object-text-800", "space-100"]],
    [option, ["gap-icon-and-text", "gap-text-lines", "object-icon", "object-padding-700", "object-text-1000", "object-text-800"]],
    // The height of an option decides how high a list grows.
    [list, ["gap-components", "gap-icon-and-text", "object-icon", "object-padding-1000", "object-padding-300", "object-padding-700"]],
  ]) {
    const css = renderCss(entry, entries);
    const used = new Set([...css.matchAll(/var\((--stylos-(?:object|gap|space)-[\w-]+)[,)]/g)].map(([, name]) => name));
    assert.deepEqual([...used].sort(), rows.map((name) => `--stylos-${name}`), entry.id);
    assert.doesNotMatch(css, /undefined|null|NaN/);
  }
});

test("a made sheet styles no component but its own", () => {
  // Kinds of options share the names of their parts, and their sheets stand on one page.
  // The place around a list has no class, and every component that opens a list has one.
  for (const entry of entries.filter(({ look }) => look)) {
    const css = renderCss(entry, entries).replace(/\/\*[\s\S]*?\*\/|@import [^;]+;/g, "");
    const own = entry === list ? /\.stylos-dropdown(?!\w)|^\[data-dropdown-positioner\]/ : new RegExp(`\\.stylos-${slugPath(entry.id)}(?!\\w)`);
    const selectors = [...css.matchAll(/([^{};]+)\{/g)].map(([, head]) => head.trim()).filter((head) => !head.startsWith("@"));
    assert.ok(selectors.length, entry.id);
    for (const selector of selectors.flatMap((head) => head.split(/,\s*(?![^(]*\))/))) assert.match(selector, own, entry.id);
  }
});

test("a made sheet names the styles of the package that it needs", () => {
  const shared = { Button: ["surface"], "Button Icon": ["surface"], Dropdown: ["surface", "scrollbar", "surface-motion", "dropdown-navigation"], "Input Text": ["surface"], Select: ["surface"] };
  const made = entries.filter(({ look }) => look);
  for (const entry of made) {
    const css = renderCss(entry, entries);
    const files = [...css.matchAll(/^@import "\.\.\/\.\.\/behaviors\/([\w-]+)\.css";$/gm)].map(([, name]) => name);
    assert.deepEqual(files, shared[entry.id] ?? [], entry.id);
    // A private variable without a value of its own to fall back on has to come from somewhere.
    const all = css + files.map((name) => read(`packages/ui/src/behaviors/${name}.css`)).join("");
    for (const [, name] of css.matchAll(/var\((--_[\w-]+)\)/g)) assert.ok(all.includes(`${name}:`), `${entry.id}: nothing gives ${name}`);
  }
});

test("independent stylesheets include the base rules of the children used in plain HTML", () => {
  for (const [component, children] of [
    [button, ["icon"]], [small, ["icon"]], [field, ["label", "icon"]],
    [option, ["icon"]], [list, ["dropdown-item-default", "icon"]],
    [select, ["label", "icon", "button-inner", "dropdown", "dropdown-item-default"]],
  ]) {
    const css = componentCss(root, slugPath(component.id));
    assert.doesNotMatch(css, /^@import/m);
    for (const child of children) assert.ok(css.includes(`\n.stylos-${child} {`), `${component.id} lacks ${child}`);
  }
});

test("a sheet that is written by hand does not style a made component on its own", () => {
  const source = path.join(root, "packages/ui/src");
  const made = madeComponents(root);
  const text = (kind) => made.map(({ files }) => [...files].filter(([name]) => name.endsWith(kind)).map(([, file]) => file).join("")).join("");
  const worn = new Set([...text(".svelte").matchAll(/\bstylos-[a-z-]*[a-z]\b/g)].map(([name]) => name).concat(variants.map((name) => `stylos-button-${name}`)));
  // The made sheets ask for these themselves.
  const asked = new Set([...text(".css").matchAll(/@import "\.\.\/\.\.\/([^"]+)"/g)].map(([, name]) => name));
  const own = new Set(made.map(({ entry }) => `components/${slugPath(entry.id)}`));
  /** The parts of a text between separators that stand outside brackets. */
  const split = (text, isSeparator) => {
    const parts = [""];
    let depth = 0;
    for (const sign of text) {
      depth += sign === "(" || sign === "[" ? 1 : sign === ")" || sign === "]" ? -1 : 0;
      if (depth === 0 && isSeparator(sign)) parts.push("");
      else parts[parts.length - 1] += sign;
    }
    return parts.map((part) => part.trim()).filter(Boolean);
  };
  /** Every way to read a step of a selector: `:is(.a, .b)` is `.a` or `.b`. */
  const readings = (step) => {
    const [all, head, inside, tail] = /^(.*?):(?:is|where)\(((?:[^()]|\([^()]*\))*)\)(.*)$/.exec(step) ?? [];
    return all === undefined ? [step] : split(inside, (sign) => sign === ",").flatMap((one) => readings(`${head}${one}${tail}`));
  };
  const others = (step) => readings(step.replaceAll(/:(?:not|has)\((?:[^()]|\((?:[^()]|\([^()]*\))*\))*\)/g, ""))
    .map((one) => [...one.matchAll(/\.(stylos-[\w-]+)/g)].map(([, name]) => name));
  let read = 0;
  for (const file of readdirSync(source, { recursive: true }).filter((name) => name.endsWith(".css")).sort()) {
    if (own.has(path.dirname(file)) || asked.has(file)) continue;
    const css = readFileSync(path.join(source, file), "utf8").replaceAll(/\/\*[\s\S]*?\*\//g, "");
    for (const [, head] of css.matchAll(/([^{};]+)\{/g)) for (const selector of split(head.trim().startsWith("@") ? "" : head, (sign) => sign === ",")) {
      const steps = split(selector, (sign) => /[\s>+~]/.test(sign));
      const isOurs = (names) => names.length > 0 && names.every((name) => worn.has(name));
      const held = steps.slice(0, -1).some((step) => others(step).every((names) => names.some((name) => !worn.has(name))));
      assert.ok(held || !others(steps.at(-1)).some(isOurs), `${file}: ${selector}`);
      read++;
    }
  }
  assert.ok(read > 500, `${read}`);
});

test("the package has the components as the contracts make them", () => {
  for (const { entry, files } of madeComponents(root)) for (const [name, text] of files) {
    // The types of every component are made at the build and are not kept in git.
    if (name === "props.ts") continue;
    assert.equal(read(`${COMPONENTS_DIR}/${slugPath(entry.id)}/${name}`), text, `${entry.id}: run npm run ui:generate`);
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

test("a made component draws what it is asked for", async () => {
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
      .replaceAll(/from ['"]\.{1,2}\/(?:.*\/)?([\w-]+)\.(?:svelte|ts)['"]/g, (_, file) => `from "./${inner[file]}.mjs"`));
    return (await import(pathToFileURL(module))).default;
  };
  const made = (id, inner) => load(readFileSync(path.join(out, "made", slugPath(id), `${pascalName(id)}.svelte`), "utf8"), slugPath(id), inner);
  // Svelte leaves its own marks in comments.
  const plain = (component, props) => render(component, { props }).body.replaceAll(/<!--.*?-->/g, "").replaceAll(/>\s+(?=<)/g, ">").trim();
  try {
    assert.deepEqual(buildComponents(root, path.join(out, "made")), ["Button", "Button Icon", "Button Inner", "Dropdown", "Dropdown Item Default", "Input Text", "Label", "Select"]);
    const icon = createRawSnippet(() => ({ render: () => "<svg></svg>" }));
    // The drawing of a mark has its own tests, and nothing is measured on a server.
    await load("<script>let { name } = $props();</script><i data-name={name}></i>", "icon");
    writeFileSync(path.join(out, "measure.mjs"), "export const observeFieldsets = () => {};\nexport const inputTextBehavior = () => {};\nexport const singleSelectBehavior = () => {};\n");
    writeFileSync(path.join(out, "context.mjs"), readFileSync(path.join(out, "made/dropdown/context.ts"), "utf8"));

    const buttons = await made("Button");
    assert.match(plain(buttons, { hasLeadingIcon: true, leadingIcon: icon }), /data-leading-icon.*<svg>/s, "the icon is drawn");
    await made("Label");
    await made("Button Inner");

    const parts = { Label: "label", Icon: "icon", "input-text": "measure" };
    const typed = await made("Input Text", parts);
    const error = plain(typed, { validation: "error", hasTrailingIcon: true, trailingIcon: icon });
    assert.match(error, /aria-invalid="true".*<i data-name="error">.*<svg>/s, "the mark and the icon are drawn");
    const bare = structuredClone(field);
    delete bare.look.marks.error;
    const quiet = await load(renderComponent(bare, readVocabulary(root)).get("InputText.svelte"), "bare", parts);
    const marked = (validation) => /stylos-input-text-validation/.test(plain(quiet, { validation }));
    assert.deepEqual(["error", "warning", "off"].map(marked), [false, true, false], "a result without an icon has no mark");
    assert.match(plain(quiet, { validation: "error" }), /aria-invalid="true"/, "and is still told");

    const options = await made("Dropdown Item Default", { Icon: "icon", context: "context" });
    assert.match(plain(options, { isSelected: "true" }), /<i data-name="check">/, "the mark is drawn");
    await made("Dropdown", { context: "context" });
    const both = await load(`<script>import List from "../List.svelte"; import Option from "../Option.svelte";</script>
      <List size="large">{#snippet contentSlot()}<Option size="small" />{/snippet}</List>`, "both", { List: "dropdown", Option: "dropdown-item-default" });
    assert.deepEqual(plain(both, {}).match(/data-size="[^"]*"/g), ['data-size="large"', 'data-size="large"'], "an option takes the size of its list");

    const selects = await made("Select", { ...parts, ButtonInner: "button-inner", Dropdown: "dropdown", "single-select": "measure" });
    for (const component of [typed, selects]) {
      for (const state of ["default", "read only", "disabled"]) for (const value of ["", "one"]) {
        for (const validation of ["off", "error", "warning", "success"]) for (const hasClearButton of [true, false]) {
          const html = plain(component, { state, value, validation, ...(component === selects && { hasClearButton }) });
          const editable = state === "default";
          const expected = editable ? validation : "off";
          assert.ok(html.includes(`data-validation="${expected}"`));
          assert.equal(html.includes('aria-invalid="true"'), expected === "error");
          assert.equal(html.includes('data-name="arrow_drop_down"'), component === selects && editable);
          assert.equal(html.includes('data-name="close"'), component === selects && editable && !!value && hasClearButton);
          assert.equal(/data-name="(error|warning|check_circle)"/.test(html), expected !== "off");
        }
      }
    }
    assert.match(plain(selects, { value: "one", hasClearButton: true, validation: "warning" }),
      /<i data-name="close">.*<i data-name="warning">.*<i data-name="arrow_drop_down">/s, "the button, the mark and the arrow, in this order");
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

  const armed = structuredClone(select);
  armed.look.parts = ["leading icon", "value", "suffix text", "arrow", "validation", "clear"];
  assert.doesNotThrow(() => renderComponent(armed, vocabulary, entries), "the order after the value is free");
  armed.look.parts = ["suffix text", "value", "clear", "validation", "arrow"];
  assert.throws(() => renderComponent(armed, vocabulary, entries), /"select" takes one icon before the value/);

  const turned = structuredClone(option);
  turned.look.parts.reverse();
  assert.throws(() => renderComponent(turned, vocabulary), /"option" takes one icon, two texts and the mark of a chosen option, in this order/);

  // A list is as high as its options, so it has to find them.
  const lonely = entries.map((entry) => (entry.id === option.id ? { ...entry, look: null } : entry));
  assert.throws(() => renderComponent(list, vocabulary, lonely), /look\.option is "Dropdown Item Default", which has no look of its own/);
  const short = structuredClone(list);
  short.api = short.api.filter(({ name }) => name !== "search slot");
  assert.throws(() => renderComponent(short, vocabulary, entries), /"list" needs search slot in api/);
});
