import test from "node:test";
import assert from "node:assert/strict";

import path from "node:path";
import { fileURLToPath } from "node:url";

import { buildCss } from "../build-css.mjs";
import { renderCss } from "../build-components.mjs";
import { buildColorsSnapshot } from "../build-colors-data.mjs";
import { readNaming } from "../check-tokens.mjs";
import { loadEffectStyles } from "./effect-styles.mjs";
import { renderLibrary } from "./figma-library.mjs";
import { loadRegistry } from "./registry.mjs";
import { TODAY, applySetting, mainDraft, mainHue, mainHues } from "./setting.mjs";
import { renderSizes } from "./size-css.mjs";
import { loadSurfaceMotionProfile } from "./surface-motion-profiles.mjs";
import { loadCanonical, resolve } from "./tokens.mjs";
import { allSettings, loadDensity } from "./version.mjs";

const root = path.resolve(fileURLToPath(new URL("../..", import.meta.url)));
const entries = loadRegistry(root);
const snapshot = buildColorsSnapshot(root);
const today = applySetting(root);
const colorOf = ({ collections }, role, mode) => resolve(collections, "color", role, mode);

test("today's setting gives today's tokens", () => {
  const { css } = buildCss({ collections: loadCanonical(root), naming: readNaming(root), effectStyles: loadEffectStyles(root), surfaceMotion: loadSurfaceMotionProfile(root) });
  assert.equal(today.css, css);
  assert.deepEqual(today.setting, TODAY);
  assert.equal(mainHue(snapshot), TODAY.main);
});

test("another main colour moves the roles of the main tone to the same steps of its hue, and nothing else", () => {
  const { roles, changes, scale } = mainDraft(snapshot, "teal");
  assert.deepEqual([changes, scale], [[], []]);
  for (const { before, after } of roles) assert.equal(after, before.replace("/indigo/", "/teal/"));

  const teal = applySetting(root, { main: "teal" });
  const moved = new Set(roles.map(({ path: role }) => role));
  const expected = snapshot.roles.map(({ path: role }) => role).filter((role) => role.split("/").includes("primary") && !role.endsWith("/disabled"));
  assert.deepEqual([...moved].sort(), expected.sort());
  for (const { path: role } of snapshot.roles) for (const mode of ["light", "dark"]) {
    const [before, after] = [today, teal].map((product) => colorOf(product, role, mode));
    assert.equal(after.alpha, before.alpha, role);
    if (!moved.has(role)) assert.equal(after.value, before.value, role);
  }
  // A role that is named after a hue keeps it, also where the hue was the main one.
  assert.equal(colorOf(teal, "text/special/indigo", "light").value, colorOf(today, "text/special/indigo", "light").value);
});

test("the halo of a focused field follows the main colour in both themes, as strong as it was", () => {
  const halo = ({ effectStyles }) => effectStyles.get("focus/base").layers.find(({ color }) => !color.ref).color;
  const { palette } = snapshot;
  const [was, is] = [halo(today), halo(applySetting(root, { main: "teal" }))];
  assert.deepEqual([...is.values], [["light", palette["teal/900"].light], ["dark", palette["teal/800"].dark]]);
  assert.deepEqual(is.alpha, was.alpha);
  assert.deepEqual([...halo(today).values], [...loadEffectStyles(root).get("focus/base").layers.find(({ color }) => !color.ref).color.values]);
});

test("text on the main colour can be read with every hue that a product may choose", () => {
  const luminance = (hex) => {
    const [r, g, b] = [1, 3, 5].map((at) => Number.parseInt(hex.slice(at, at + 2), 16) / 255)
      .map((value) => (value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4));
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  };
  const contrast = (one, other) => {
    const [dark, light] = [luminance(one), luminance(other)].sort((a, b) => a - b);
    return (light + 0.05) / (dark + 0.05);
  };
  assert.equal(mainHues(snapshot).length, 22);
  for (const main of mainHues(snapshot)) {
    const product = applySetting(root, { main });
    for (const mode of ["light", "dark"]) {
      const at = (role) => colorOf(product, role, mode).value;
      const holds = (text, surface, least) => assert.ok(contrast(at(text), at(surface)) >= least,
        `${main}, ${mode}: ${text} on ${surface} is ${contrast(at(text), at(surface)).toFixed(2)}`);
      for (const state of ["default", "hover", "active"]) holds("text/inverted", `surface/bold/primary/${state}`, 4.5);
      for (const state of ["default", "hover"]) holds("text/primary", `surface/subtle/primary/${state}`, 4.5);
      holds("text/primary", "background/base", 4.5);
    }
  }
});

test("a choice that a product does not have is refused, and the message names the ones it has", () => {
  assert.throws(() => applySetting(root, { anchor: 33 }), /anchor is 33\. A product may choose 32, 34, 36/);
  assert.throws(() => applySetting(root, { difference: 0.18 }), /difference is 0\.18\. A product may choose 0\.16, 0\.2/);
  assert.throws(() => applySetting(root, { main: "mono" }), /main is "mono"\. A product may choose slate/);
  assert.throws(() => applySetting(root, { icon: 0.7 }), /A setting has no icon/);
});

/** What the rows of sizes.css are worth on an element with these attributes, by the order of the rules. */
function computed(css, attributes) {
  const found = {};
  for (const [, selectors, body] of css.replace(/\/\*[\s\S]*?\*\//, "").matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
    const applies = selectors.split(",").map((one) => one.trim()).some((one) => {
      const [, name, value] = /^\[([\w-]+)(?:="([^"]+)")?\]$/.exec(one) ?? [];
      return name && name in attributes && (value === undefined || value === attributes[name]);
    });
    if (applies) for (const [, name, value] of body.matchAll(/(--[\w-]+): ([^;]+);/g)) found[name] = value;
  }
  const worth = (value) => (value.startsWith("var(") ? worth(found[value.slice(4, -1)]) : value);
  return Object.fromEntries(Object.entries(found).map(([name, value]) => [name, worth(value)]));
}

test("a row has the same size in CSS and in Figma, in every setting, density and size", () => {
  let compared = 0;
  for (const { anchor, difference } of allSettings(loadDensity(root, entries))) {
    const library = renderLibrary(root, entries, { ...today, setting: { anchor, difference } });
    const { size, density, scale } = library.collections;
    const css = renderSizes(library);
    density.modes.forEach((oneDensity, d) => size.modes.forEach((oneSize, s) => {
      const made = computed(css, { "data-density": oneDensity, "data-size": oneSize });
      for (const [name, { values, code }] of Object.entries(size.variables)) {
        if (!code) continue;
        const step = density.variables[values[s].slice("density:".length)].values[d];
        assert.equal(made[code.slice(4, -1)], `${scale.variables[step.slice("scale:".length)].values[0]}px`, `${name}, ${oneSize}, ${oneDensity}, ${anchor}`);
        compared++;
      }
    }));
  }
  assert.ok(compared >= 18 * 15 * 20, `${compared}`);
});

test("a density alone sets the rows of the medium size, for the gaps of a page", () => {
  const css = readSizes();
  assert.deepEqual(computed(css, { "data-density": "compact" }), computed(css, { "data-density": "compact", "data-size": "medium" }));
});

test("the two files of tokens have every variable that the made components use", () => {
  const known = new Set([...`${today.css}${readSizes()}`.matchAll(/(--stylos-[\w-]+):/g)].map(([, name]) => name));
  for (const entry of entries.filter(({ look }) => look)) {
    const css = renderCss(entry);
    const used = [...css.matchAll(/var\((--stylos-[\w-]+)/g)].map(([, name]) => name);
    assert.ok(used.length);
    for (const name of used) assert.ok(known.has(name), `${entry.id}: nothing gives ${name}`);
  }
});

function readSizes() {
  return renderSizes(renderLibrary(root, entries, today));
}
