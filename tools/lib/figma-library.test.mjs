import test from "node:test";
import assert from "node:assert/strict";

import { fileURLToPath } from "node:url";

import { buildCss, composeShadows } from "../build-css.mjs";
import { renderCss } from "../build-components.mjs";
import { NOTE, TODAY, renderLibrary } from "./figma-library.mjs";
import { overhang, valuesOf } from "./look.mjs";
import { readNaming } from "../check-tokens.mjs";
import { loadRegistry } from "./registry.mjs";
import { loadCanonical, resolve } from "./tokens.mjs";
import { SIZES, allSettings, buildLadder, loadDensity, readBase, sizeRows, spacesOf } from "./version.mjs";

const root = fileURLToPath(new URL("../../", import.meta.url));
const collections = loadCanonical(root);
const entries = loadRegistry(root);
const button = entries.find(({ id }) => id === "Button");
const density = loadDensity(root, entries);
const base = readBase(collections);
const library = renderLibrary(root, entries);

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
    .filter(([name]) => name.startsWith(start)).map(([, { scopes }]) => scopes.join()))];
  const fill = "FRAME_FILL,SHAPE_FILL";
  assert.deepEqual(["surface/", "background/", "text/", "border/", "shadow/"].map((start) => offered("color", start)),
    [[fill], [fill], ["TEXT_FILL,SHAPE_FILL"], ["STROKE_COLOR"], [""]]);
  assert.deepEqual(["object/height", "object/padding", "object/text", "gap/"].map((start) => offered("size", start)),
    [["WIDTH_HEIGHT"], ["GAP"], ["FONT_SIZE,LINE_HEIGHT"], ["GAP"]]);
  assert.deepEqual([offered("palette.light", ""), offered("palette.dark", ""), offered("scale", ""), offered("density", "object/")], [[""], [""], [""], [""]]);
});

test("each level of sizes points only to the one before it", () => {
  const targets = (name) => new Set(Object.values(library.collections[name].variables).flatMap(({ values }) =>
    values.map((value) => (typeof value === "string" ? value.split(":")[0] : "a number"))));
  assert.deepEqual(targets("component"), new Set(["size", "radius", "density"]));
  assert.deepEqual(targets("size"), new Set(["density"]));
  assert.deepEqual(targets("density"), new Set(["scale", "a number"]));
  // The exceptions: a step that is the same in every size, and the place of an icon.
  const past = (name, target) => Object.entries(library.collections[name].variables)
    .filter(([, { values }]) => values.some((value) => (target ? String(value).startsWith(target) : typeof value === "number"))).map(([key]) => key);
  assert.deepEqual(past("component", "density:"), ["input/label padding", "table/padding"]);
  assert.ok(past("density").every((key) => key.startsWith("object/icon place/")));
});

test("in every setting, size and density the variables give the sizes of the record, in whole pixels", () => {
  const { system } = density;
  let compared = 0;
  for (const setting of allSettings(density)) {
    const made = renderLibrary(root, entries, setting);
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
      });
      for (const [step, value] of spacesOf(system, at)) assert.equal(worth(made, `density:space/${step}`, { density: mode }), value);
    }
    for (const { values } of Object.values(made.collections.density.variables)) {
      for (const value of values) assert.ok(Number.isInteger(typeof value === "string" ? Number(value.slice("scale:px ".length)) : value));
    }
  }
  assert.equal(compared, allSettings(density).length * 3 * SIZES.length * 25);
});

test("a medium button at today's setting has the sizes of the record", () => {
  assert.deepEqual(library.settings, TODAY);
  const on = { density: "regular", size: "medium" };
  const of = (name) => worth(library, `component:button/${name}`, on);
  assert.deepEqual(["height", "padding", "gap", "icon", "icon place", "text", "radius"].map(of), [40, 20, 6, 26, 23, 20, 6]);
});

test("the theme is switched in one place, and every colour is then the recorded one", () => {
  for (const [name, { values, code }] of Object.entries(library.collections.color.variables)) {
    ["light", "dark"].forEach((theme, i) => {
      const { value, alpha } = resolve(collections, "color", name, theme);
      assert.equal(worth(library, `color:${name}`, { color: theme }), alpha === 1 ? value : `${value}@${alpha}`);
      assert.ok(values[i]);
    });
    assert.ok(code.startsWith("var(--stylos-color-"));
  }
});

test("Figma and code take the same colour for every variant, tone and state", () => {
  const css = renderCss(button);
  const states = ["default", "hover", "active", "disabled"];
  let compared = 0;
  for (const variant of valuesOf(button, "variant")) {
    const set = library.sets.find(({ name }) => name.toLowerCase() === `button ${variant}`);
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
  assert.equal(compared, 180);
});

test("a name in CSS exists: in tokens.css, or in the styles that are made", () => {
  const { css } = buildCss({ collections, naming: readNaming(root) });
  for (const name of ["color", "radius", "border", "font", "palette.light", "palette.dark"]) {
    for (const [key, { code }] of Object.entries(library.collections[name].variables)) {
      assert.ok(css.includes(`${code.slice(4, -1)}:`), `${name}:${key} is ${code}, which tokens.css does not have`);
    }
  }
  const rows = new Set(Object.values(library.collections.size.variables).map(({ code }) => code));
  const used = [...renderCss(button).matchAll(/var\(--stylos-(?:object|gap)-[\w-]+\)/g)].map(([name]) => name);
  assert.ok(used.length >= 5);
  for (const name of used) assert.ok(rows.has(name), `${name} is no row in Figma`);
});

test("a shadow has the layers that the CSS has, in the same order", () => {
  const composed = composeShadows(collections.find(({ name }) => name === "effect"), []);
  assert.equal(Object.keys(library.shadows).length, composed.length);
  for (const { level, layers } of composed) {
    const own = library.shadows[`elevation/${level}`].map(({ color, y, blur, spread }) =>
      `0 ${y}px ${blur}px ${spread}px ${library.collections.color.variables[color.replace("color:", "")].code}`);
    assert.deepEqual(own, layers);
  }
});

test("Button has a set for each variant, with the properties of its contract", () => {
  assert.deepEqual(library.sets.map(({ name }) => name), button.figma.sources.map(({ name }) => name));
  for (const set of library.sets) {
    assert.deepEqual(set.start, { tone: "primary", size: "medium", state: "default" });
    assert.deepEqual(set.properties.map(({ name }) => name), ["is focused", "has leading icon", "leading icon", "label text", "has trailing icon", "trailing icon"]);
    assert.deepEqual(set.parts.map(({ name }) => name), [...button.look.parts, "focus"]);
    assert.ok(set.description.startsWith(button.summary) && set.description.endsWith(NOTE));
    for (const part of set.parts) {
      for (const name of [part.size, part.width].filter(Boolean)) assert.notEqual(worth(library, name, {}), undefined);
    }
  }
  // The ring stands 2 px away from a corner of 6, so its own corner is 8.
  assert.equal(worth(library, library.sets[0].parts.at(-1).radius, {}), 8);
});

test("a look that cannot be drawn is refused", () => {
  const change = (fix) => {
    const entry = structuredClone(button);
    fix(entry.look);
    return entries.map((other) => (other.id === "Button" ? entry : other));
  };
  assert.throws(() => renderLibrary(root, change((look) => { look.height = "40px"; })), /look\.height points to "40px"/);
  assert.throws(() => renderLibrary(root, change((look) => { look.radius = "radius/extra large"; })), /no radius is 12, which the focus ring needs/);
});
