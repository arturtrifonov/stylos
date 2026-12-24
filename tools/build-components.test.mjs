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
const entries = loadRegistry(root);
const [button, small, label, field, select, option, list] = ["Button", "Button Inner", "Label", "Input Text", "Select", "Dropdown Item Default", "Dropdown"].map((id) => entries.find((entry) => entry.id === id));
const [variants, tones, sizes] = ["variant", "tone", "size"].map((name) => valuesOf(button, name));

// While the package has its own components, the made ones are held against them. The
// computed styles were compared in a browser; here are the parts that a change can break
// without one.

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

test("every colour of the button inside a component is the one that the package has today", () => {
  const [today, made] = [declarations(read("packages/ui/src/components/button-inner/button-inner.css")), declarations(renderCss(small, entries))];
  const own = ".stylos-button-inner";
  const all = (sheet, selectors) => Object.assign({}, ...selectors.map((selector) => { assert.ok(sheet.has(own + selector), selector); return sheet.get(own + selector); }));
  // A pressed button is under the pointer too.
  const cases = {
    default: [[""], [""]],
    hover: [["", ':is(:hover, [data-state="hover"]):not(:disabled)'], ["", ":enabled:hover"]],
    active: [["", ':is(:hover, [data-state="hover"]):not(:disabled)', ':is(:active, [data-state="active"]):not(:disabled)'], ["", ":enabled:hover", ":enabled:active"]],
    disabled: [["", ':is(:disabled, [data-state="disabled"])'], ["", ":disabled"]],
  };
  for (const [state, [before, after]] of Object.entries(cases)) {
    const [was, now] = [all(today, before), all(made, after)];
    assert.equal(now["--_stylos-button-inner-fill-color"], was["--_stylos-button-inner-surface"], `fill of ${state}`);
    // In the package whoever holds the button may give it another colour, but not while it is switched off.
    const color = now.color === "var(--_stylos-button-inner-text-color)" ? now["--_stylos-button-inner-text-color"]
      : now.color.replace("var(--_stylos-button-inner-text-color)", now["--_stylos-button-inner-text-color"]);
    assert.equal(color, was["--_stylos-button-inner-foreground"], `icon of ${state}`);
  }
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
    [small, ["object-height"], ["components/button-inner/button-inner.css"]],
    [select, ["gap-icon-and-text", "gap-label-and-field", "object-height", "object-icon", "object-icon-secondary", "object-padding-1000",
      "object-text-1000", "object-text-800", "space-100"],
      ["behaviors/field.css", "behaviors/compact-field.css", "components/select/select.css"]],
    [option, ["gap-icon-and-text", "gap-text-lines", "object-icon", "object-padding-700", "object-text-1000", "object-text-800"],
      ["behaviors/dropdown-item.css", "components/dropdown-item-default/dropdown-item-default.css"]],
    // The height of an option decides how high a list grows.
    [list, ["gap-components", "gap-icon-and-text", "object-icon", "object-padding-1000", "object-padding-300", "object-padding-700"],
      ["components/dropdown/dropdown.css"]],
  ]) {
    const css = renderCss(entry, entries);
    const files = [...renderComponent(entry, readVocabulary(root), entries).values()].join("");
    const set = new Set([...css.matchAll(/(--[\w-]+):/g), ...files.matchAll(/style:(--[\w-]+)=/g)].map(([, name]) => name));
    const used = new Set([...css.matchAll(/var\((--[\w-]+)[,)]/g)].map(([, name]) => name));
    const tokens = [...used].filter((name) => !set.has(name));
    // Rows and steps, which tokens.css does not have yet.
    const isRow = (name) => /^--stylos-(object|gap|space)-/.test(name);
    assert.deepEqual(tokens.filter(isRow).sort(), rows.map((name) => `--stylos-${name}`), entry.id);
    const sheets = today.map((file) => read(`${source}/${file}`)).join("");
    for (const name of tokens.filter((token) => !isRow(token))) {
      assert.ok([")", ","].some((end) => sheets.includes(`var(${name}${end}`)), `${name} is not a variable that ${entry.id} uses today`);
    }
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
  const shared = { Button: ["surface"], Dropdown: ["surface", "scrollbar", "surface-motion", "dropdown-navigation"], "Input Text": ["surface"], Select: ["surface"] };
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

test("every colour of an option is the one that the package has today", () => {
  const today = declarations(read("packages/ui/src/behaviors/dropdown-item.css"));
  const made = declarations(renderCss(option, entries));
  const [row, chosen, off] = [".stylos-dropdown-item", '[data-is-selected="true"]', '[data-state="disabled"]'];
  // From the weakest rule to the strongest one: a chosen option under the pointer takes all four.
  const cases = { "": [], hover: [`:not(${off}):hover`], active: [`:not(${off}):hover`, `:not(${off}):active`], off: [off] };
  let compared = 0;
  for (const [name, states] of Object.entries(cases)) for (const is of ["", chosen]) {
    const all = ["", ...states].flatMap((state) => (is ? [state, is + state] : [state]));
    const from = (sheet, own) => Object.assign({}, ...all.map((selector) => sheet.get(own + selector)));
    const now = from(made, `${row}-default`);
    const worth = (value) => { const [, inner] = value?.match(/^var\((--_[\w-]+)\)$/) ?? []; return inner ? now[inner] : value; };
    const before = from(today, row);
    assert.equal(worth(now.color), before.color, `text of ${name}${is}`);
    assert.equal(worth(now["background-color"]), before["background-color"] ?? before.background, `fill of ${name}${is}`);
    compared++;
  }
  assert.equal(compared, 8);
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
      .replaceAll(/from ['"]\.{1,2}\/(?:.*\/)?([\w-]+)\.(?:svelte|ts)['"]/g, (_, file) => `from "./${inner[file]}.mjs"`));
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
    assert.deepEqual(buildComponents(root, path.join(out, "made")), ["Button", "Button Inner", "Dropdown", "Dropdown Item Default", "Input Text", "Label", "Select"]);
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
    writeFileSync(path.join(out, "measure.mjs"), "export const inputTextBehavior = () => {};\nexport const singleSelectBehavior = () => {};\n");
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

    for (const [side, dir] of [["made", path.join(out, "made/dropdown")], ["today", path.join(root, "packages/ui/src/components/dropdown")]]) {
      writeFileSync(path.join(out, `${side}-context.mjs`), readFileSync(path.join(dir, "context.ts"), "utf8"));
    }
    const options = await pair("Dropdown Item Default", (side) => ({ Icon: "icon", context: `${side}-context` }));
    options.same({ value: "" });
    for (const interaction of ["option", "action"]) for (const size of [undefined, ...sizes]) for (const state of ["default", "disabled"]) {
      for (const isSelected of ["false", "true"]) for (const value of ["", "one"]) for (const hasIcon of yes) for (const hasAdditionalText of yes) {
        options.same({ interaction, size, state, isSelected, value, hasIcon, hasAdditionalText, icon, labelText: "One <of> them", additionalText: "More" });
      }
    }
    assert.equal(options.count(), 385);
    assert.match(plain(options.made, { isSelected: "true" }), /<i data-name="check">/, "the mark is drawn");

    const lists = await pair("Dropdown", (side) => ({ context: `${side}-context` }));
    const inside = createRawSnippet(() => ({ render: () => "<li>One</li>" }));
    lists.same({});
    for (const size of sizes) for (const contentRole of ["listbox", "group"]) for (const contentSlot of [undefined, inside]) {
      for (const backSlot of [undefined, inside]) for (const searchSlot of [undefined, inside]) for (const actionsSlot of [undefined, inside]) {
        for (const more of [{}, { id: "list", accessibleName: "Kinds", maxHeight: "200px" }]) lists.same({ size, contentRole, contentSlot, backSlot, searchSlot, actionsSlot, ...more });
      }
    }
    assert.equal(lists.count(), 321);

    const inners = await pair("Button Inner", () => ({}));
    inners.same({});
    for (const state of ["default", "disabled"]) for (const accessibleName of ["", "Clear <the> field"]) for (const descriptionIds of ["", "hint"]) for (const id of [undefined, "clear"]) {
      for (const inside of [undefined, icon]) inners.same({ state, accessibleName, descriptionIds, id, icon: inside });
    }
    assert.equal(inners.count(), 33);

    const selects = await pair("Select", (side) => ({
      Label: `${side}-label`, Icon: "icon", ButtonInner: `${side}-button-inner`, Dropdown: `${side}-dropdown`, "input-text": "measure", "single-select": "measure",
    }));
    selects.same({});
    at = 0;
    for (const state of ["default", "read only", "disabled"]) for (const validation of checks) for (const value of ["", "one"]) {
      for (const hasLeadingIcon of yes) for (const hasClearButton of yes) for (const hasSuffixText of yes) for (const hasLabel of yes) {
        at++;
        selects.same({
          size: sizes[at % 5], state, validation, value, hasLeadingIcon, hasClearButton, hasSuffixText, hasLabel, leadingIcon: icon,
          hasPlaceholder: at % 3 > 0, hasAdditionalText: at % 5 > 2, isRequired: at % 4 === 1, suffixText: at % 7 ? "mm" : "", inputText: at % 2 ? "First <one>" : "",
          id: at % 3 ? `select-${at}` : undefined, descriptionIds: at % 6 ? undefined : "hint", accessibleName: at % 9 ? "Contract" : undefined,
          clearAccessibleName: at % 4 ? undefined : "Empty it", labelIds: at % 8 ? undefined : "head", name: "n", form: "f", maxHeight: at % 5 ? "" : "200px",
          children: at % 2 ? inside : undefined,
        });
      }
    }
    assert.equal(selects.count(), 385);
    const full = plain(selects.made, { value: "one", hasClearButton: true, validation: "warning" });
    assert.match(full, /<i data-name="close">.*<i data-name="warning">.*<i data-name="arrow_drop_down">/s, "the button, the mark and the arrow, in this order");

    const both = await load(`<script>import List from "../List.svelte"; import Option from "../Option.svelte";</script>
      <List size="large">{#snippet contentSlot()}<Option size="small" />{/snippet}</List>`, "both", { List: "made-dropdown", Option: "made-dropdown-item-default" });
    assert.deepEqual(plain(both, {}).match(/data-size="[^"]*"/g), ['data-size="large"', 'data-size="large"'], "an option takes the size of its list");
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
