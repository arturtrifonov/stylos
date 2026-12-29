import test from "node:test";
import assert from "node:assert/strict";

import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { FIGMA_LIBRARY, settingOf, writeProduct } from "../build-components.mjs";
import { buildColorsSnapshot } from "../build-colors-data.mjs";
import { addHue, exportChanges } from "./color-changes/model.mjs";
import { checkSetting, choicesOf, contrastOf, generate } from "./generator.mjs";
import { TODAY, TONES, settingWith } from "./setting.mjs";
import { SIZES } from "./version.mjs";

const root = path.resolve(fileURLToPath(new URL("../..", import.meta.url)));
const choices = choicesOf(root);
const made = (some, options) => generate(root, settingWith(some), options);

/** The draft of a person who added the hue brick in Colors and changed two steps of teal. */
function draftOfColors() {
  const snapshot = buildColorsSnapshot(root);
  const palette = addHue(snapshot.palette, "brick", "red");
  palette["teal/700"] = { ...palette["teal/700"], dark: "#1c5a55" };
  palette["teal/900"] = { ...palette["teal/900"], light: "#8fd8d0" };
  return exportChanges(snapshot, palette);
}

test("every value that is offered may be chosen, and no other", () => {
  assert.deepEqual([choices.anchor[0], choices.anchor.at(-1), choices.sizeStep, choices.hues.length], [32, 48, ["small", "large"], 22]);
  assert.deepEqual([choices.densities, choices.always], [["compact", "regular", "spacious"], "regular"]);
  assert.deepEqual(choices.spacing, [-3,-2,-1,0,1,2,3]);
  assert.deepEqual(choices.sizes, SIZES);
  assert.equal(choices.requiredSize, "medium");
  assert.deepEqual(settingOf({ sizes: "small, medium, large" }), settingWith({ sizes: ["small", "medium", "large"] }));
  assert.equal(checkSetting(root, settingWith({ sizes: ["small"] }))[0].at, "sizes");
  assert.deepEqual(choices.iconScale, [90,100,110]);
  assert.deepEqual(settingOf({ spacing: "-3", "icon-scale": "110" }), settingWith({ spacing: -3, iconScale: 110 }));
  const one = (name) => choices[name].map((value) => ({ [name]: value }));
  const tones = Object.keys(choices.tones).flatMap((tone) => choices.hues.map((hue) => ({ tones: { [tone]: hue } })));
  const densities = choices.densities.map((density) => ({ densities: [...new Set([choices.always, density])] }));
  for (const some of [...one("anchor"), ...one("sizeStep"), ...one("spacing"), ...one("iconScale"), ...densities, ...tones]) assert.deepEqual(checkSetting(root, settingWith(some)), []);
  assert.deepEqual(Object.keys(choices.tones), TONES);
});

test("a tone has its roles with their steps, and a sample is the filled button in that hue", async () => {
  const { tones } = choices;
  assert.deepEqual(TONES.map((tone) => Object.keys(tones[tone].roles).length), [10, 9, 9, 9, 9, 29]);
  assert.deepEqual([tones.primary.roles["surface/bold/primary/default"], tones.danger.roles["surface/bold/danger/default"]],
    [{ light: "700", dark: "700" }, { light: "600", dark: "700" }]);
  const { css } = await made({ tones: { primary: "teal", danger: "rose" } });
  const palette = (name) => new RegExp(`--stylos-palette-${name}: (#\\w+);`).exec(css)[1];
  for (const [tone, hue] of [["primary", "teal"], ["danger", "rose"]]) {
    for (const theme of ["light", "dark"]) {
      const step = tones[tone].roles[`surface/bold/${tone}/default`][theme];
      assert.equal(tones[tone].samples[hue][theme].toLowerCase(), palette(`${theme}-${hue}-${step}`).toLowerCase());
    }
  }
});

test("the service and the build of a product get the same files from the same setting", async (t) => {
  const out = mkdtempSync(path.join(tmpdir(), "stylos-product-"));
  t.after(() => rmSync(out, { recursive: true, force: true }));
  // A person sees a draft, and the build reads the published setting as JSON.
  const draft = await made({ anchor: 34, sizeStep: "small", densities: ["spacious", "regular"], tones: { primary: "teal" } });
  const published = JSON.parse(JSON.stringify(draft.settings));
  writeProduct(await generate(root, published), out);
  const file = (name) => readFileSync(path.join(out, name), "utf8");
  assert.equal(file("tokens.css"), draft.css);
  assert.deepEqual(JSON.parse(file(FIGMA_LIBRARY)), JSON.parse(JSON.stringify(draft.library)));
  assert.deepEqual(draft.library.settings, published);
  assert.deepEqual(Object.keys(draft.library.icons).sort(), ["add", "arrow_drop_down", "check", "check_circle", "close", "error", "warning"]);
  // The options of the command line ask for the same setting, in any order.
  const asked = settingOf({ anchor: "34", "size-step": "small", densities: "regular, spacious", primary: "teal" });
  assert.equal((await generate(root, asked)).css, draft.css);
  assert.deepEqual(settingOf({}), TODAY);
});

test("the heights are those of the five sizes in every density that the product has", async () => {
  const rows = ({ heights }) => Object.fromEntries(Object.entries(heights).map(([density, sizes]) => [density, SIZES.map((size) => sizes[size])]));
  assert.deepEqual(rows(await made({})), { compact: [20, 24, 32, 40, 48], regular: [24, 32, 40, 48, 56], spacious: [32, 40, 48, 56, 64] });
  assert.deepEqual(rows(await made({ anchor: 34, sizeStep: "small" })), { compact: [20, 24, 28, 34, 40], regular: [24, 28, 34, 40, 44], spacious: [28, 34, 40, 44, 48] });
  const two = rows(await made({ densities: ["regular", "compact"] }));
  assert.deepEqual(Object.entries(two), [["compact", [20, 24, 32, 40, 48]], ["regular", [24, 32, 40, 48, 56]]], "from the densest one");
});

/** The rules with a density or a size, which stand after the tokens. */
const rulesOf = (css) => css.slice(css.lastIndexOf("/* GENERATED")).split("\n\n").map((rule) => rule.trim());

test("a density that the product does not have is in no file, and the others stay as they were", async () => {
  const [all, two, one] = await Promise.all([undefined, ["compact", "regular"], ["regular"]].map((densities) => made(densities ? { densities } : {})));
  const rules = ({ css }) => rulesOf(css).flatMap((rule) => /\[data-density="(\w+)"\]/.exec(rule)?.[1] ?? []);
  assert.deepEqual([all, two, one].map(rules), [["regular", "compact", "spacious"], ["regular", "compact"], ["regular"]]);
  assert.deepEqual([all, two, one].map(({ library }) => library.collections.density.modes), [["regular", "compact", "spacious"], ["regular", "compact"], ["regular"]]);
  for (const { css, library } of [two, one]) {
    assert.equal(css.slice(0, css.lastIndexOf("/* GENERATED")), all.css.slice(0, all.css.lastIndexOf("/* GENERATED")));
    for (const rule of rulesOf(css)) assert.ok(rulesOf(all.css).includes(rule));
    assert.deepEqual(library.sets, all.library.sets);
    for (const [name, { values }] of Object.entries(library.collections.density.variables)) {
      assert.deepEqual(values, all.library.collections.density.variables[name].values.slice(0, values.length), name);
    }
  }
});

test("only a tone that a person changed has a remark, where its button is hard to read", async () => {
  assert.deepEqual([contrastOf("#ffffff", "#000000"), contrastOf("#767676", "#ffffff").toFixed(2)], [21, "4.54"]);
  const remarks = async (tones, before) => (await made({ tones }, before && { before: settingWith({ tones: before }) })).remarks;
  // Stylos has 3.1 to 3.4 itself, and that is not the choice of the product.
  assert.deepEqual(await remarks({}), []);
  assert.deepEqual(await remarks({ primary: "teal", info: "sky" }), []);
  const rose = { tone: "danger", hue: "rose", theme: "light", state: "default", contrast: 3.74, least: 4.5 };
  assert.deepEqual(await remarks({ danger: "rose" }), [rose]);
  assert.deepEqual((await made({ tones: { danger: "rose" } }, { before: null })).remarks, [rose], "a project without a revision");
  assert.deepEqual(await remarks({ danger: "rose" }, { danger: "rose" }), [], "it was so in the last revision");
  assert.deepEqual((await remarks({}, { danger: "rose" })).map(({ tone, hue }) => [tone, hue]), [["danger", "red"]], "going back is a change too");
});

test("a palette that a person changed in Colors reaches the check, the files and the remarks", async () => {
  const colors = draftOfColors();
  const setting = settingWith({ tones: { primary: "teal", info: "brick" } });
  assert.deepEqual([checkSetting(root, setting).length, checkSetting(root, setting, colors).length], [1, 0]);
  const { css, remarks } = await generate(root, setting, { colors });
  assert.match(css, /--stylos-palette-dark-teal-700: #1c5a55;/i);
  // It is hard to read in another theme and in another state than with the hues of Stylos.
  assert.deepEqual(remarks.filter(({ tone }) => tone === "primary").map(({ theme, state, contrast }) => [theme, state, contrast]),
    [["light", "active", 1.56], ["dark", "default", 2.3]]);
  // A contrast that only rounds to 4.5 is not written as 4.5.
  const palette = addHue(buildColorsSnapshot(root).palette, "brick", "red");
  palette["brick/600"] = { ...palette["brick/600"], light: "#1c8178" };
  const almost = await made({ tones: { danger: "brick" } }, { colors: exportChanges(buildColorsSnapshot(root), palette) });
  assert.deepEqual(almost.remarks.map(({ contrast, least }) => [contrast, least]), [[4.49, 4.5]]);
});

test("a setting that a product may not have gives nothing", async () => {
  await assert.rejects(made({ anchor: 33, tones: { danger: "brick" } }), /^Error: anchor is 33.*\ntones\.danger is "brick"/);
  await assert.rejects(generate(root), /^Error: A setting is a group of values, and not undefined/);
});

test("the command stops at a wrong choice before it deletes anything, and says what is hard to read", (t) => {
  // It writes only inside build/.
  mkdirSync(path.join(root, "build"), { recursive: true });
  const out = mkdtempSync(path.join(root, "build/test-product-"));
  t.after(() => rmSync(out, { recursive: true, force: true }));
  const [old, draft] = ["old.txt", "colors.json"].map((name) => path.join(out, name));
  writeFileSync(old, "");
  const run = (...options) => spawnSync(process.execPath, [path.join(root, "tools/build-components.mjs"), "--out", path.relative(root, out), ...options], { encoding: "utf8" });
  const wrong = run("--anchor", "33");
  assert.deepEqual([wrong.status, wrong.stdout, existsSync(old)], [1, "", true]);
  assert.match(wrong.stderr, /^anchor is 33\. A product may choose/);
  writeFileSync(draft, JSON.stringify(draftOfColors()));
  const right = run("--danger", "rose", "--densities", "regular", "--colors", draft);
  assert.deepEqual([right.status, right.stderr, existsSync(old)], [0, "", false]);
  assert.match(right.stdout, /NOTE: the text of a danger button has a contrast of 3\.74 in the light theme \(default\), below 4\.5/);
  assert.match(readFileSync(path.join(out, "tokens.css"), "utf8"), /--stylos-palette-dark-teal-700: #1c5a55;/i);
  assert.doesNotMatch(readFileSync(path.join(out, "tokens.css"), "utf8"), /data-density="compact"/);
});
