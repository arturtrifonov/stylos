import test from "node:test";
import assert from "node:assert/strict";

import path from "node:path";
import { fileURLToPath } from "node:url";

import { buildCss } from "../build-css.mjs";
import { renderCss } from "../build-components.mjs";
import { buildColorsSnapshot } from "../build-colors-data.mjs";
import { readNaming } from "../check-tokens.mjs";
import { projectColor, rgbFromHex, toCoordinate } from "@stylos/engine";
import { addHue, assignRole, exportChanges, noAssignments, rampPaths } from "./color-changes/model.mjs";
import { loadEffectStyles } from "./effect-styles.mjs";
import { renderLibrary } from "./figma-library.mjs";
import { loadRegistry, slugPath } from "./registry.mjs";
import { TODAY, TONES, applySetting, checkSetting, huesOf, settingWith, toneSteps } from "./setting.mjs";
import { projectStyles } from "./css-output.mjs";
import { loadSystemInputs } from "./engine-inputs.mjs";
import { renderSizes } from "./size-css.mjs";
import { loadSurfaceMotionProfile } from "./surface-motion-profiles.mjs";
import { loadCanonical } from "./tokens.mjs";
import { allSettings, loadDensity, SIZES } from "./version.mjs";

const root = path.resolve(fileURLToPath(new URL("../..", import.meta.url)));
const entries = loadRegistry(root);
const snapshot = buildColorsSnapshot(root);
const today = applySetting(root, TODAY);
/** The product that chose these hues. */
const withTones = (tones, colors) => applySetting(root, settingWith({ tones }), colors);
const colorOf = ({ semantics }, role, mode) => semantics.roles[role][mode];

/** The part of tokens.css with the sizes, which comes after the tokens. */
const sizesIn = (css) => css.slice(css.lastIndexOf("/* GENERATED"));

test("today's setting gives today's tokens", () => {
  const { css, manifest } = buildCss({ collections: loadCanonical(root), naming: readNaming(root), effectStyles: loadEffectStyles(root), surfaceMotion: loadSurfaceMotionProfile(root) });
  assert.equal(today.css, `${css}
:root, [data-density], [data-size] {
  --stylos-button-radius: var(--stylos-radius-medium);
  --stylos-input-radius: var(--stylos-radius-medium);
  --stylos-tag-radius: var(--stylos-radius-small);
}

${sizesIn(today.css)}`);
  assert.deepEqual(today.setting, TODAY);
  assert.deepEqual(projectStyles(today, loadSystemInputs(root).cssMetadata).manifest, manifest);
});

/** What moves and what stays when a product has other hues for its tones. */
function compare(tones, product, before = today) {
  const moved = new Set(snapshot.roles.map(({ path: role }) => role)
    .filter((role) => role.split("/").some((part) => part in tones) && !role.endsWith("/disabled")));
  for (const { path: role } of snapshot.roles) for (const mode of ["light", "dark"]) {
    const [was, is] = [before, product].map((one) => colorOf(one, role, mode));
    assert.equal(is.alpha, was.alpha, role);
    assert[moved.has(role) ? "notEqual" : "equal"](is.value, was.value, `${role}, ${mode}`);
  }
  return moved;
}

test("another hue moves the roles of its tone to the same steps, and nothing else", () => {
  assert.deepEqual(TONES.map(tone => TODAY.tones[tone]), ["indigo", "blue", "green", "amber", "red", "slate"]);
  for (const [tone, hue] of [["primary", "teal"], ["info", "sky"], ["success", "emerald"], ["warning", "orange"], ["danger", "rose"]]) {
    const product = withTones({ [tone]: hue });
    const moved = compare({ [tone]: hue }, product);
    for (const role of moved) for (const mode of ["light", "dark"]) {
      const expected = today.semantics.roles[role][mode].ref.replace(`/${TODAY.tones[tone]}/`, `/${hue}/`);
      assert.equal(product.semantics.roles[role][mode].ref, expected);
    }
    assert.deepEqual(Object.keys(toneSteps(snapshot, tone)).sort(), [...moved].sort());
    // A role that is named after a hue keeps it, also where a tone had the hue.
    const special = `text/special/${TODAY.tones[tone]}`;
    assert.equal(colorOf(product, special, "light").value, colorOf(today, special, "light").value);
  }
});

test("a product with a red main colour can have another red for danger", () => {
  const colors = { primary: "red", danger: "rose", success: "emerald", warning: "yellow" };
  const product = withTones(colors);
  compare(colors, product);
  for (const mode of ["light", "dark"]) {
    const [main, danger] = ["primary", "danger"].map((tone) => colorOf(product, `surface/bold/${tone}/default`, mode).value);
    assert.notEqual(main, danger, mode);
  }
});

const halo = ({ effects }) => effects.styles["focus/base"].layers.find(({ color }) => !color.ref).color.values;
const haloColors = product => Object.entries(halo(product)).map(([mode, { value }]) => [mode, value]);

test("the halo of a focused field follows the main colour in both themes, as strong as it was", () => {
  const { palette } = snapshot;
  const product = withTones({ primary: "teal" });
  assert.deepEqual(haloColors(product), [["light", palette["teal/900"].light], ["dark", palette["teal/800"].dark]]);
  for (const mode of ["light", "dark"]) assert.equal(halo(product)[mode].alpha, halo(today)[mode].alpha);
  const recorded = [...loadEffectStyles(root).get("focus/base").layers.find(({ color }) => !color.ref).color.values];
  assert.deepEqual(haloColors(today), recorded);
  assert.deepEqual(haloColors(withTones({ danger: "rose" })), recorded);
});

/** Holds the text on the surfaces of these tones to the contrast that the hues of today have. */
function readable(product, name, tones = TONES.filter(tone => tone !== "base")) {
  const luminance = (hex) => {
    const [r, g, b] = [1, 3, 5].map((at) => Number.parseInt(hex.slice(at, at + 2), 16) / 255)
      .map((value) => (value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4));
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  };
  const contrast = (one, other) => {
    const [dark, light] = [luminance(one), luminance(other)].sort((a, b) => a - b);
    return (light + 0.05) / (dark + 0.05);
  };
  for (const tone of tones) for (const mode of ["light", "dark"]) {
    const at = (role) => colorOf(product, role, mode).value;
    const holds = (text, surface, least) => assert.ok(contrast(at(text), at(surface)) >= least,
      `${name}, ${mode}: ${text} on ${surface} is ${contrast(at(text), at(surface)).toFixed(2)}`);
    // In light these three tones take a lighter step than the other two, and with the hues
    // of today their surfaces have a contrast of 3.1 to 3.4.
    const least = mode === "light" && ["success", "warning", "danger"].includes(tone) ? 3 : 4.5;
    for (const state of ["default", "hover", "active"]) holds("text/inverted", `surface/bold/${tone}/${state}`, least);
    for (const state of ["default", "hover"]) holds(`text/${tone}`, `surface/subtle/${tone}/${state}`, least);
    holds(`text/${tone}`, "background/base", 4.5);
  }
}

test("text can be read on every tone with every hue of the palette", () => {
  const hues = huesOf(snapshot, snapshot.palette);
  assert.equal(hues.length, 22);
  for (const hue of hues) readable(withTones(Object.fromEntries(TONES.filter(tone => tone !== "base").map((tone) => [tone, hue]))), hue);
});

const lchOf = (hex) => toCoordinate(rgbFromHex(hex), "oklch").lch;

/**
 * The palette with one more hue, added as in Colors: a copy of a hue, turned by some degrees
 * in the whole row and made displayable. Every step keeps its lightness.
 */
function withHue(name, from, turn) {
  const palette = addHue(snapshot.palette, name, from);
  const angle = (lchOf(snapshot.palette[`${from}/600`].light)[2] + turn + 360) % 360;
  for (const path of rampPaths(palette, name)) {
    palette[path] = Object.fromEntries(Object.entries(palette[path]).map(([mode, hex]) => {
      const [l, c] = lchOf(hex);
      return [mode, projectColor({ space: "oklch", lch: [l, c, angle] }).hex];
    }));
  }
  return palette;
}

test("text can be read on a hue that was added to the palette in Colors", () => {
  // A larger turn can need a correction by hand: red turned to green loses contrast.
  for (const hue of huesOf(snapshot, snapshot.palette)) for (const turn of [-15, 15]) {
    const colors = exportChanges(snapshot, withHue("added", hue, turn));
    readable(withTones(Object.fromEntries(TONES.filter(tone => tone !== "base").map((tone) => [tone, "added"])), colors), `${hue} turned by ${turn}`);
  }
});

test("a hue that was added to the palette in Colors is a hue like the others", () => {
  const palette = withHue("brick", "red", 14);
  const colors = exportChanges(snapshot, palette, {}, assignRole(snapshot, noAssignments(), "border/danger", "light", "palette/pink/700"));
  const product = withTones({ danger: "brick", primary: "brick" }, colors);
  assert.equal(colorOf(product, "surface/bold/danger/default", "light").value, palette["brick/600"].light);
  assert.equal(colorOf(product, "surface/bold/danger/hover", "dark").value, palette["brick/800"].dark);
  assert.match(product.css, /--stylos-color-surface-bold-danger-default: var\(--stylos-palette-light-brick-600\)/);
  assert.deepEqual(haloColors(product), [["light", palette["brick/900"].light], ["dark", palette["brick/800"].dark]]);
  // What a person chose for one role in Colors is stronger than the choice for the tone.
  assert.equal(colorOf(product, "border/danger", "light").value, snapshot.palette["pink/700"].light);
  assert.equal(colorOf(product, "border/danger", "dark").value, palette["brick/800"].dark);
  // It has roles of its own, and in Figma it is in the palette of both themes.
  assert.ok(product.semantics.roles["text/special/brick"]);
  const { collections } = renderLibrary(root, entries, product);
  assert.equal(Object.values(collections).filter(({ variables }) => "brick/600" in variables).length, 2);
  assert.throws(() => withTones({ danger: "brick" }), /danger is "brick"\. A product may choose slate/);
});

test("a choice that a product does not have is refused at its place, and the message names the ones it has", () => {
  const wrong = [
    [{ anchor: 33 }, "anchor", /^anchor is 33\. A product may choose 32, 34, 36/],
    [{ anchor: "34" }, "anchor", /^anchor is "34"/],
    [{ sizeStep: 0.18 }, "sizeStep", /^sizeStep is 0\.18\. A product may choose small, large$/],
    [{ tones: { warning: "mono" } }, "tones.warning", /^tones\.warning is "mono"\. A product may choose slate/],
    [{ tones: { unknown: "slate" } }, "tones.unknown", /^A setting has no tones\.unknown/],
    [{ icon: 0.7 }, "icon", /^A setting has no icon/],
    [{ densities: ["compact"] }, "densities", /^densities has no regular/],
    [{ densities: ["regular", "dense"] }, "densities", /\["regular","dense"\]\. A product may choose compact, regular, spacious/],
    [{ densities: ["regular", "regular"] }, "densities", /each of them once/],
    [{ densities: "regular" }, "densities", /^densities is "regular"/],
  ];
  for (const [choices, at, reason] of wrong) {
    const setting = settingWith(choices);
    const [error, ...more] = checkSetting(root, setting);
    assert.deepEqual([error.at, more], [at, []]);
    assert.match(error.reason, reason);
    assert.throws(() => applySetting(root, setting), { message: error.reason });
  }
  // A setting that lacks a value does not get the one of today, and no answer of a stranger stops the check.
  for (const name of Object.keys(TODAY)) {
    const { [name]: gone, ...others } = TODAY;
    assert.deepEqual(checkSetting(root, others).map(({ at }) => at), [name]);
  }
  assert.deepEqual(checkSetting(root, { ...TODAY, tones: { primary: "teal" } }).map(({ at }) => at), ["tones.info", "tones.success", "tones.warning", "tones.danger"]);
  assert.deepEqual([undefined, null, [], "teal"].map((setting) => checkSetting(root, setting).length), [1, 1, 1, 1]);
  assert.deepEqual([null, [], "teal"].map((tones) => checkSetting(root, { ...TODAY, tones }).map(({ at }) => at)), [["tones"], ["tones"], ["tones"]]);
  assert.deepEqual(checkSetting(root, TODAY), []);
  // Whoever starts from the setting of today and changes it changes only their own.
  settingWith({}).densities.pop();
  assert.equal(TODAY.densities.length, 3);
});

/**
 * What the rows of a size are worth on an element with these attributes, by the order of the
 * rules. Without attributes it is the page itself.
 */
function computed(css, attributes) {
  const found = {};
  const isPage = Object.keys(attributes).length === 0;
  for (const [, selectors, body] of css.replace(/\/\*[\s\S]*?\*\//, "").matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
    const applies = selectors.split(",").map((one) => one.trim()).some((one) => {
      if (one === ":root") return isPage;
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
  const record = loadDensity(root, entries);
  for (const { anchor, sizeStep } of allSettings(record)) {
    const product = applySetting(root, settingWith({ anchor, sizeStep }));
    const library = renderLibrary(root, entries, product);
    const { size, density, scale } = library.collections;
    const css = sizesIn(product.css);
    density.modes.forEach((oneDensity, d) => size.modes.forEach((oneSize, s) => {
      const made = computed(css, { "data-density": oneDensity, "data-size": oneSize });
      const position = record.system.densities.get(oneDensity) + 1 + SIZES.indexOf(oneSize);
      assert.equal(made["--stylos-object-height"], record.system.objects[sizeStep][anchor][position] + "px");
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

test("the styles of a product have the sizes of its Figma library, although they read no contract", () => {
  for (const choices of [{}, { anchor: 34, sizeStep: "small", densities: ["spacious", "regular"] }]) {
    const product = applySetting(root, settingWith(choices));
    const { collections, settings } = renderLibrary(root, entries, product);
    assert.equal(sizesIn(product.css), renderSizes(product.geometry, settings));
    assert.deepEqual(collections.density.modes, ["regular", ...settings.densities.filter(name => name !== "regular")]);
  }
});

test("a density alone sets the rows of the medium size, for the gaps of a page", () => {
  const css = sizesIn(today.css);
  assert.deepEqual(computed(css, { "data-density": "compact" }), computed(css, { "data-density": "compact", "data-size": "medium" }));
  // A page that names no density is regular, which is why every product has it.
  assert.deepEqual(computed(css, {}), computed(css, { "data-density": "regular", "data-size": "medium" }));
});

test("tokens.css has every variable that the made components use", () => {
  const known = new Set([...today.css.matchAll(/(--stylos-[\w-]+):/g)].map(([, name]) => name));
  for (const entry of entries.filter(({ look }) => look)) {
    const css = renderCss(entry, entries);
    const used = [...css.matchAll(/var\((--stylos-[\w-]+)(,?)/g)].map(([, name, comma]) => ({ name, other: Boolean(comma) }));
    assert.ok(used.length);
    // Whoever holds a component may set a variable with its name, and it does without.
    const offered = ({ name, other }) => other && (name.startsWith(`--stylos-${slugPath(entry.id)}-`) ||
      (entry.family && name === `--stylos-${slugPath(entry.family)}-shadow`));
    for (const one of used) assert.ok(known.has(one.name) || offered(one), `${entry.id}: nothing gives ${one.name}`);
  }
});

test("CSS and Figma consume the same resolved rows at the extreme project settings", () => {
  for (const [anchor, spacing, iconScale] of [[32, -3, 90], [48, 3, 110]]) {
    const product = applySetting(root, settingWith({ anchor, spacing, iconScale }));
    const { collections } = renderLibrary(root, entries, product);
    const { size, density, scale } = collections;
    const css = sizesIn(product.css);
    for (const [d, mode] of density.modes.entries()) for (const [s, name] of size.modes.entries()) {
      const row = product.geometry.byDensity[mode];
      const index = product.geometry.sizes.indexOf(name);
      const values = computed(css, { "data-density": mode, "data-size": name });
      for (const [role, run] of Object.entries(row.rows)) {
        const variable = size.variables[role];
        const distance = density.variables[variable.values[s].slice("density:".length)].values[d];
        assert.equal(scale.variables[distance.slice("scale:".length)].values[0], run[index]);
        assert.equal(values[variable.code.slice(4, -1)], run[index] + "px");
      }
    }
  }
});
