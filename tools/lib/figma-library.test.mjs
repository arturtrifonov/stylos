import test from "node:test";
import assert from "node:assert/strict";

import { fileURLToPath } from "node:url";

import { buildCss, composeShadows } from "../build-css.mjs";
import { renderCss } from "../build-components.mjs";
import { NOTE, renderLibrary } from "./figma-library.mjs";
import { loadEffectStyles } from "./effect-styles.mjs";
import { valuesOf } from "./look.mjs";
import { overhang } from "./size-levels.mjs";
import { readNaming } from "../check-tokens.mjs";
import { loadRegistry } from "./registry.mjs";
import { TODAY, applySetting, settingWith } from "./setting.mjs";
import { loadCanonical, resolve } from "./tokens.mjs";
import { SIZES, allSettings, buildLadder, loadDensity, readBase, sizeRows, spacesOf } from "./version.mjs";

const root = fileURLToPath(new URL("../../", import.meta.url));
const collections = loadCanonical(root);
const entries = loadRegistry(root);
const [button, inner, label, field, select, option, list] = ["Button", "Button Inner", "Label", "Input Text", "Select", "Dropdown Item Default", "Dropdown"].map((id) => entries.find((entry) => entry.id === id));
const density = loadDensity(root, entries);
const base = readBase(collections);
const library = renderLibrary(root, entries);
const setOf = (name) => library.sets.find((set) => set.name === name);
/** Changes the contract of one component, and leaves the others as they are. */
const change = (from, fix) => {
  const entry = structuredClone(from);
  fix(entry.look, entry);
  return entries.map((other) => (other === from ? entry : other));
};

/** What a variable is worth where these modes are on: a value, whatever it points through. */
function worth({ collections: made }, name, on) {
  const [, collection, key] = /^([^:]+):(.+)$/.exec(name);
  const { modes, variables } = made[collection];
  const value = variables[key].values[Math.max(0, modes.indexOf(on[collection]))];
  return typeof value === "string" && made[value.split(":")[0]] ? worth({ collections: made }, value, on) : value;
}

test("every variable has a value in each mode, and points only to a variable that exists", () => {
  for (const [name, { modes, variables }] of Object.entries(library.collections)) {
    for (const [key, { values, scopes }] of Object.entries(variables)) {
      assert.equal(values.length, modes.length, `${name}:${key}`);
      assert.ok(Array.isArray(scopes), `${name}:${key} has no scopes`);
      modes.forEach((mode) => assert.notEqual(worth(library, `${name}:${key}`, { [name]: mode }) ?? null, null, `${name}:${key}`));
    }
  }
  assert.doesNotMatch(JSON.stringify(library), /undefined|NaN/);
});

test("Figma offers a variable where it fits, and offers no inner number", () => {
  const offered = (collection, start) => [...new Set(Object.entries(library.collections[collection].variables)
    .filter(([name]) => name.startsWith(start) && !name.endsWith(" inset")).map(([, { scopes }]) => scopes.join()))];
  const fill = "FRAME_FILL,SHAPE_FILL";
  assert.deepEqual(["surface/", "background/", "text/", "border/", "shadow/"].map((start) => offered("color", start)),
    [[fill], [fill], ["TEXT_FILL,SHAPE_FILL"], ["STROKE_COLOR"], [""]]);
  assert.deepEqual(["object/height", "object/padding", "object/text", "gap/"].map((start) => offered("size", start)),
    [["WIDTH_HEIGHT"], ["GAP"], ["FONT_SIZE,LINE_HEIGHT"], ["GAP"]]);
  assert.deepEqual(library.collections.component.variables["dropdown item/text inset"].scopes, [], "the inset is for the drawing only");
  assert.deepEqual([offered("palette.light", ""), offered("palette.dark", ""), offered("scale", ""), offered("density", "object/")], [[""], [""], [""], [""]]);
});

test("each level of sizes points only to the one before it", () => {
  const targets = (name) => new Set(Object.values(library.collections[name].variables).flatMap(({ values }) =>
    values.map((value) => (typeof value === "string" ? value.split(":")[0] : "a number"))));
  assert.deepEqual(targets("component"), new Set(["size", "radius", "density"]));
  assert.deepEqual(targets("size"), new Set(["density"]));
  assert.deepEqual(targets("density"), new Set(["scale", "a number"]));
  // The exceptions: a step that is the same in every size, the place of an icon, and the space around a text beside it.
  const past = (name, target) => Object.entries(library.collections[name].variables)
    .filter(([, { values }]) => values.some((value) => (target ? String(value).startsWith(target) : typeof value === "number"))).map(([key]) => key);
  assert.deepEqual(past("component", "density:"), ["input/label padding", "table/padding"]);
  assert.ok(past("density").every((key) => /^object\/(icon place|icon secondary place|text\/1000 inset)\//.test(key)));
});

test("in every setting, size and density the variables give the sizes of the record, in whole pixels", () => {
  const { system } = density;
  let compared = 0;
  for (const setting of allSettings(density)) {
    const made = renderLibrary(root, entries, applySetting(root, settingWith(setting)));
    const ladder = buildLadder(base, { ...setting, system });
    for (const [mode, shift] of system.densities) {
      const at = { ladder, anchor: setting.anchor, shift };
      const rows = sizeRows(base, system, at);
      SIZES.forEach((size, i) => {
        const on = { density: mode, size };
        for (const [name, values] of rows) {
          assert.equal(worth(made, `size:${name}`, on), values[i], `${name}, ${size}, ${mode}, ${setting.anchor}`);
          compared++;
        }
        const icon = rows.get("object/icon")[i];
        assert.equal(worth(made, "component:button/icon place", on), icon - overhang(icon));
        assert.equal(worth(made, "component:button/padding", on), rows.get("object/padding/1600")[i]);
        const inset = worth(made, "component:dropdown item/text inset", on);
        assert.ok(inset > 0 && Number.isInteger(inset));
        assert.equal(rows.get("object/text/1000")[i] + 2 * inset, icon, "a line of an option is as high as its icon");
        const text = 1 + rows.get("object/padding/300")[i] + rows.get("object/padding/700")[i];
        assert.ok(Math.abs(text - rows.get("object/padding/1000")[i]) <= 3, "the text of an option stays near the text of the field above it");
      });
      for (const [step, value] of spacesOf(system, at)) assert.equal(worth(made, `density:space/${step}`, { density: mode }), value);
    }
    for (const { values } of Object.values(made.collections.density.variables)) {
      for (const value of values) assert.ok(Number.isInteger(typeof value === "string" ? Number(value.slice("scale:px ".length)) : value));
    }
  }
  assert.equal(compared, allSettings(density).length * 3 * SIZES.length * 26);
});

test("at today's setting a medium component has the sizes of the record", () => {
  assert.deepEqual(library.settings, TODAY);
  const on = { density: "regular", size: "medium" };
  const sizes = (id) => Object.fromEntries(Object.keys(library.collections.component.variables)
    .filter((name) => name.startsWith(`${id}/`)).map((name) => [name.slice(id.length + 1), worth(library, `component:${name}`, on)]));
  assert.deepEqual(sizes("button"), { height: 40, padding: 20, gap: 6, icon: 26, "icon place": 23, text: 20, radius: 6 });
  assert.deepEqual(sizes("label"), { gap: 3, text: 18, "text secondary": 14 });
  assert.deepEqual(sizes("input"), {
    height: 40, padding: 12, gap: 6, icon: 26, "icon place": 23, "icon secondary": 18, "icon secondary place": 16, text: 18, "text secondary": 14,
    "label gap": 4, "label padding": 2, radius: 6,
  });
  // Alone it is as high as any object. A field gives it the size of a small icon.
  assert.deepEqual(sizes("button inner"), { height: 40, radius: 1000 });
  assert.deepEqual(sizes("dropdown item"), {
    padding: 8, "padding block": 6, gap: 6, "line gap": 3, icon: 26, "icon place": 23, text: 18, "text inset": 4, "text secondary": 14, radius: 4,
  });
  assert.deepEqual(sizes("dropdown"), { padding: 4, "padding end": 12, "band padding": 12, "band gap": 10, "back padding": 8, radius: 6 });
});

test("the theme is switched in one place, and every colour is then the recorded one", () => {
  // The halo of a focused field has a colour that is no role, so it is recorded with the shadow.
  const [halo] = loadEffectStyles(root).get("focus/base").layers.map(({ color }) => color).filter(({ ref }) => !ref);
  const { "focus/primary": own, ...roles } = library.collections.color.variables;
  assert.deepEqual(own, { values: ["light", "dark"].map((theme) => `${halo.values.get(theme)}@${halo.alpha}`), scopes: [] }, "no name in CSS, and offered nowhere");
  for (const [name, { values, code }] of Object.entries(roles)) {
    ["light", "dark"].forEach((theme, i) => {
      const { value, alpha } = resolve(collections, "color", name, theme);
      assert.equal(worth(library, `color:${name}`, { color: theme }), alpha === 1 ? value : `${value}@${alpha}`);
      assert.ok(values[i]);
    });
    assert.ok(code.startsWith("var(--stylos-color-"));
  }
});

test("Figma and code take the same colour for every variant, tone and state", () => {
  const states = ["default", "hover", "active", "disabled"];
  let compared = 0;
  for (const entry of entries.filter(e => e.family === "Button")) {
    const css = renderCss(entry).replaceAll("--_stylos-button-icon-", "--_stylos-button-");
    for (const variant of valuesOf(entry, "variant")) {
      const set = library.sets.find(({ name }) => name.toLowerCase() === `${entry.id.toLowerCase()} ${variant}`);
      for (const tone of valuesOf(button, "tone")) {
        const [, body] = css.split(`.stylos-button-${variant}[data-tone="${tone}"] {`)[1].match(/^([^}]*)\}/);
        const own = Object.fromEntries([...body.matchAll(/--_stylos-button-(\w+)-color-(\w+): ([^;]+);/g)].map(([, place, state, value]) => [`${place}/${state}`, value]));
        for (const state of states) for (const place of ["fill", "border", "text"]) {
          const inCode = own[`${place}/${state}`] ?? own[`${place}/default`] ?? "transparent";
          const color = set.colors[`${tone}/${state}`][place];
          const inFigma = color ? library.collections.color.variables[color.replace("color:", "")].code : "transparent";
          assert.equal(inFigma, inCode, `${place} of ${variant}, ${tone}, ${state}`);
          compared++;
        }
      }
    }
  }
  assert.equal(compared, 360);
});

test("a name in CSS exists: in tokens.css, or in the styles that are made", () => {
  const { css } = buildCss({ collections, naming: readNaming(root) });
  for (const name of ["color", "radius", "border", "font", "palette.light", "palette.dark"]) {
    for (const [key, { code }] of Object.entries(library.collections[name].variables)) {
      if (!code) continue;
      assert.ok(css.includes(`${code.slice(4, -1)}:`), `${name}:${key} is ${code}, which tokens.css does not have`);
    }
  }
  const rows = new Set(Object.values(library.collections.size.variables).map(({ code }) => code));
  for (const [entry, least] of [[button, 5], [inner, 1], [label, 3], [field, 8], [select, 8], [option, 7], [list, 7]]) {
    const used = [...renderCss(entry, entries).matchAll(/var\(--stylos-(?:object|gap)-[\w-]+\)/g)].map(([name]) => name);
    assert.ok(used.length >= least);
    for (const name of used) assert.ok(rows.has(name), `${entry.id}: ${name} is no row in Figma`);
  }
});

test("a shadow has the layers that the CSS has, in the same order", () => {
  const composed = composeShadows(collections.find(({ name }) => name === "effect"), []);
  const styles = loadEffectStyles(root);
  assert.equal(Object.keys(library.shadows).length, composed.length + styles.size);
  const colorOf = (color) => library.collections.color.variables[color.replace("color:", "")];
  for (const { level, layers } of composed) {
    const own = library.shadows[`elevation/${level}`].map(({ color, y, blur, spread }) => `0 ${y}px ${blur}px ${spread}px ${colorOf(color).code}`);
    assert.deepEqual(own, layers);
  }

  // The halo of a focused field is recorded whole, and a colour in it may be no role.
  const { css } = buildCss({ collections, naming: readNaming(root), effectStyles: styles });
  const halos = [...css.matchAll(/--stylos-focus-base:\s*([^;]+);/g)].map(([, value]) => value.replaceAll(/\s+/g, " "));
  const own = ["light", "dark"].map((_, i) => library.shadows["focus/base"].map(({ color, x = 0, y, blur, spread }) => {
    const { code, values } = colorOf(color);
    const [hex, alpha] = values[i].split("@");
    const channels = [1, 3, 5].map((at) => Number.parseInt(hex.slice(at, at + 2), 16)).join(" ");
    return `${x}px ${y}px ${blur}px ${spread}px ${code ?? `rgb(${channels} / ${alpha})`}`;
  }).join(", "));
  assert.deepEqual(own, [...new Set(halos)]);
});

test("Button has a set for each variant, with the properties of its contract", () => {
  const sets = library.sets.filter(({ page }) => page === "Button");
  assert.deepEqual(sets.map(({ name }) => name), button.figma.sources.map(({ name }) => name));
  for (const set of sets) {
    assert.deepEqual(set.start, { tone: "primary", size: "medium", state: "default" });
    assert.deepEqual(set.properties.map(({ name }) => name), ["is focused", "has leading icon", "leading icon", "label text", "has trailing icon", "trailing icon"]);
    assert.deepEqual(set.parts.map(({ name }) => name), [...button.look.parts, "focus"]);
    assert.ok(set.description.startsWith(button.summary) && set.description.endsWith(NOTE));
    for (const part of set.parts) {
      for (const name of [part.size, part.width].filter(Boolean)) assert.notEqual(worth(library, name, {}), undefined);
    }
  }
  // The ring stands 2 px away from a corner of 6, so its own corner is 8.
  assert.equal(worth(library, sets[0].parts.at(-1).radius, {}), 8);
});

test("Figma and code take the same colour for every state and result of a check of a label, a field and a select, and of an option", () => {
  /** What the made styles give where these attributes and conditions are on, as a browser chooses. */
  const cascade = (entry, on) => {
    const found = {};
    const rules = [...renderCss(entry).replaceAll(/\/\*[\s\S]*?\*\/|@import [^;]+;/g, "").matchAll(/([^{}]+)\{([^{}]*)\}/g)]
      .map(([, selector, body]) => ({ selector: selector.trim(), body })).filter(({ body }) => /-color: /.test(body));
    const weight = (selector) => (selector.match(/\[|:(?!has|not)|\.|input/g) ?? []).length;
    for (const { selector, body } of rules.sort((a, b) => weight(a.selector) - weight(b.selector))) {
      const wants = selector.replace(/^\.stylos-[\w-]+/, "").match(/:not\(\[data-[^\]]+\]\)(?::\w+)?|\[data-[^\]]+\]|:has\(.*\)$/g) ?? [];
      if (wants.every((want) => on.includes(want))) for (const [, name, value] of body.matchAll(/--_stylos-[\w-]+?-((?:text-secondary|mark-fill|fill|border|text|placeholder|mark|marker)-color): ([^;]+);/g)) found[name] = value;
    }
    return found;
  };
  const typed = (pseudo) => `:has(> .stylos-input-text-field > input${pseudo})`;
  const open = ":enabled:not([readonly])";
  const pressed = (pseudo) => `:has(> .stylos-select-field > .stylos-select-trigger${pseudo})`;
  const live = ':enabled:not([aria-readonly="true"])';
  const enabled = ':not([data-state="disabled"])';
  const states = {
    Label: { disabled: ['[data-state="disabled"]'] },
    // Whoever clicks a field is also over it, so a focused one is hovered too.
    "Input Text": {
      hover: [typed(`${open}:hover`)], focus: [typed(`${open}:hover`), typed(`${open}:focus`)], "read only": [typed("[readonly]")], disabled: [typed(":disabled")],
    },
    Select: {
      hover: [pressed(`${live}:hover`)], focus: [pressed(`${live}:hover`), pressed(`${live}:is(:focus, [aria-expanded="true"])`)],
      "read only": [pressed('[aria-readonly="true"]')], disabled: [pressed(":disabled")],
    },
    "Dropdown Item Default": { hover: [`${enabled}:hover`], active: [`${enabled}:hover`, `${enabled}:active`], disabled: ['[data-state="disabled"]'] },
  };
  // What a selector asks for: attributes, and the last condition whole.
  const by = { Label: "data-validation", "Input Text": "data-validation", Select: "data-validation", "Dropdown Item Default": "data-is-selected" };
  let compared = 0;
  for (const entry of [label, field, select, option]) for (const [at, colors] of Object.entries(setOf(entry.id).colors)) {
    const [state, value] = at.split("/");
    const css = cascade(entry, [...(states[entry.id][state] ?? []), `[${by[entry.id]}="${value}"]`]);
    for (const [place, color] of Object.entries(colors)) {
      const inCode = css[`${place.replaceAll("_", "-")}-color`];
      if (!inCode) continue;
      // A label that is switched off keeps the colour of its star, and does not show it.
      if (place === "marker" && color === null) {
        assert.match(renderCss(entry), /\[data-state="disabled"\] > span\[aria-hidden\] \{\s*display: none;/);
        continue;
      }
      assert.equal(color ? library.collections.color.variables[color.replace("color:", "")].code : "transparent", inCode, `${entry.id}: ${place} in ${at}`);
      compared++;
    }
  }
  assert.equal(compared, 5 * 3 - 1 + 2 * 14 * 7 + 8 * 3);
});

test("a label and a field have the parts and the properties of their contracts", () => {
  const names = (parts) => parts.map(({ name, parts: inner }) => (inner ? { [name]: names(inner) } : name));
  const properties = (set) => set.properties.map(({ name }) => name);
  // The label stands inside the field, so Figma needs it first.
  const order = library.sets.map(({ name }) => name);
  assert.ok(order.indexOf("Label") < order.indexOf("Input Text"));

  const name = setOf("Label");
  assert.deepEqual(names(name.parts), [{ name: ["label text", "required"] }, "additional text"]);
  assert.deepEqual(properties(name), ["label text", "is required", "has additional text", "additional text"]);
  assert.deepEqual(Object.keys(name.colors), ["default/off", "default/error", "default/warning", "default/success", "disabled/off"]);
  assert.deepEqual(name.parts[1].alwaysIn, { validation: ["error", "warning", "success"] }, "a result of a check always has its line");

  const input = setOf("Input Text");
  assert.deepEqual(names(input.parts), [{ label: ["Label"] },
    { field: ["leading icon", "value", { placeholder: ["placeholder text"] }, "suffix text", "validation", "trailing icon"] }]);
  assert.deepEqual(properties(input), ["has label", "value", "has placeholder", "placeholder text", "has leading icon", "leading icon",
    "has trailing icon", "trailing icon", "has suffix text", "suffix text"]);
  assert.equal(Object.keys(input.colors).length, 14, "a field that nobody can type in has no result of a check");
  const at = (key) => [input.colors[key].shadow, input.colors[key].sign, input.colors[key].label];
  assert.deepEqual(at("default/error"), ["elevation/1", "error", { state: "default", validation: "error" }]);
  assert.deepEqual(at("focus/success"), ["focus/base", "check_circle", { state: "default", validation: "off" }]);
  assert.deepEqual(at("disabled/off"), [null, null, { state: "disabled", validation: "off" }]);

  for (const set of [name, input]) {
    const known = new Set(properties(set));
    const check = ({ parts = [], property, shownBy, size, width, height, padding, gap, radius, disc }) => {
      for (const one of [property, shownBy].filter(Boolean)) assert.ok(known.has(one), `${set.name} has no property ${one}`);
      for (const one of [size, width, height, padding, gap, radius, disc]) {
        if (typeof one === "string" && one !== "fill") assert.notEqual(worth(library, one, {}) ?? null, null, `${set.name}: ${one}`);
      }
      parts.forEach(check);
    };
    check({ ...set.frame, parts: set.parts });
    assert.ok(set.description.endsWith(NOTE));
  }
});

test("a select is a text field that a person cannot type in, with a button and an arrow of its own", () => {
  const [small, box, typed] = ["Button Inner", "Select", "Input Text"].map(setOf);
  const names = (set) => set.parts[1].parts.map(({ name }) => name);
  const order = library.sets.map(({ name }) => name);
  for (const name of ["Button Inner", "Label"]) assert.ok(order.indexOf(name) < order.indexOf("Select"), `Figma needs ${name} first`);
  assert.deepEqual(names(box), ["leading icon", "value", "placeholder", "suffix text", "clear", "validation", "arrow"]);
  assert.deepEqual(box.properties.map(({ name }) => name), ["has label", "input text", "has placeholder", "placeholder text",
    "has leading icon", "leading icon", "has suffix text", "suffix text", "has clear button"]);
  // The same variables and colours, so that the two stand well in one form.
  assert.deepEqual(box.parts[0], typed.parts[0]);
  assert.deepEqual([box.frame, box.parts[1].height, box.parts[1].padding, box.parts[1].gap], [typed.frame, typed.parts[1].height, typed.parts[1].padding, typed.parts[1].gap]);
  for (const [at, { clear, ...colors }] of Object.entries(box.colors)) {
    assert.deepEqual(colors, typed.colors[at], at);
    assert.deepEqual(clear, { state: "default" });
  }

  assert.deepEqual([small.mode, Object.keys(small.colors), small.properties.map(({ name }) => name)],
    [undefined, ["default", "hover", "active", "disabled"], ["is focused", "icon"]], "it has the size of what it stands in");
  for (const set of [small, box]) assert.ok(set.description.endsWith(NOTE));
});

test("an option and a list have the parts and the properties of their contracts", () => {
  const row = setOf("Dropdown Item Default");
  const panel = setOf("Dropdown");
  // The options stand in the list, so Figma needs them first.
  assert.ok(library.sets.indexOf(row) < library.sets.indexOf(panel));
  assert.deepEqual(row.properties.map(({ name }) => name), ["is focused", "has icon", "icon", "label text", "has additional text", "additional text"]);
  assert.deepEqual([Object.keys(row.axes), Object.keys(row.colors).length, row.start], [["size", "state", "is selected"], 8,
    { size: "medium", state: "default", "is selected": "false" }]);
  // The ring stands inside a corner of 4, and is 2 wide.
  assert.equal(worth(library, row.parts.at(-1).radius, {}), 2);

  const slots = list.api.filter(({ kind }) => kind === "slot").map(({ name }) => name);
  assert.deepEqual(panel.parts.map(({ type, name }) => `${type} ${name}`).sort(), slots.map((name) => `slot ${name}`).sort());
  assert.deepEqual(panel.properties.map(({ name }) => name), panel.parts.map(({ shownBy }) => shownBy).filter(Boolean));
  const inside = panel.parts.flatMap(({ parts }) => parts);
  assert.ok(inside.length === 7 && inside.every(({ type, set, page }) => type === "component" && set === row.name && page === row.page));
  for (const set of [row, panel]) assert.ok(set.description.endsWith(NOTE));
});

test("a look that cannot be drawn is refused", () => {
  assert.throws(() => renderLibrary(root, change(button, (look) => { look.height = "40px"; })), /look\.height points to "40px"/);
  assert.throws(() => renderLibrary(root, change(button, (look) => { look.radius = "radius/extra large"; })), /look\.radius disagrees with the corner contract/);
  assert.throws(() => renderLibrary(root, change(label, (_, entry) => { delete entry.look; })), /input-text\.yaml: look\.label is "Label", which has no look of its own/);
  assert.throws(() => renderLibrary(root, change(inner, (_, entry) => { delete entry.look; })), /select\.yaml: look\.clear is "Button Inner", which has no look of its own/);
  assert.throws(() => renderLibrary(root, change(option, (_, entry) => { delete entry.look; })), /dropdown\.yaml: look\.option is "Dropdown Item Default", which has no look of its own/);
  assert.throws(() => renderLibrary(root, change(option, (look) => { look.radius = "radius/medium"; look.colors.text = "text/loud"; })), /takes the colour "text\/loud"/);
  assert.throws(() => renderLibrary(root, change(option, (look) => { look.radius = "radius/round"; })), /look\.radius disagrees with the corner contract/);
});
