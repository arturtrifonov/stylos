import test from "node:test";
import assert from "node:assert/strict";

import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { FIGMA_LIBRARY, settingOf, writeProduct } from "../build-components.mjs";
import { checkSetting, choicesOf, contrastOf, generate } from "./generator.mjs";
import { TODAY, TONES, settingWith } from "./setting.mjs";
import { SIZES } from "./version.mjs";

const root = path.resolve(fileURLToPath(new URL("../..", import.meta.url)));
const choices = choicesOf(root);
const made = (some, options) => generate(root, settingWith(some), options);

test("every value that is offered may be chosen, and no other", () => {
  assert.deepEqual([choices.anchor[0], choices.anchor.at(-1), choices.difference, choices.hues.length], [32, 48, [0.16, 0.2], 22]);
  assert.deepEqual([choices.densities, choices.always], [["compact", "regular", "spacious"], "regular"]);
  const one = (name) => choices[name].map((value) => ({ [name]: value }));
  const tones = Object.keys(choices.tones).flatMap((tone) => choices.hues.map((hue) => ({ tones: { [tone]: hue } })));
  const densities = choices.densities.map((density) => ({ densities: [...new Set([choices.always, density])] }));
  for (const some of [...one("anchor"), ...one("difference"), ...densities, ...tones]) assert.deepEqual(checkSetting(root, settingWith(some)), []);
  assert.deepEqual(Object.keys(choices.tones), TONES);
});

test("a tone has its roles with their steps, and a sample is the filled button in that hue", async () => {
  const { tones } = choices;
  assert.deepEqual(TONES.map((tone) => Object.keys(tones[tone].roles).length), [10, 9, 9, 9, 9]);
  assert.deepEqual([tones.primary.roles["surface/bold/primary/default"], tones.danger.roles["surface/bold/danger/default"]],
    [{ light: "700", dark: "700" }, { light: "600", dark: "700" }]);
  const { css } = await made({ tones: { primary: "teal", danger: "rose" } });
  const palette = (name) => new RegExp(`--stylos-palette-${name}: (#\\w+);`).exec(css["tokens.css"])[1];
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
  const draft = await made({ anchor: 34, difference: 0.16, densities: ["spacious", "regular"], tones: { primary: "teal" } });
  const published = JSON.parse(JSON.stringify(draft.settings));
  writeProduct(await generate(root, published), out);
  const file = (name) => readFileSync(path.join(out, name), "utf8");
  for (const name of ["tokens.css", "sizes.css"]) assert.equal(file(name), draft.css[name], name);
  assert.deepEqual(JSON.parse(file(FIGMA_LIBRARY)), JSON.parse(JSON.stringify(draft.library)));
  assert.deepEqual(draft.library.settings, published);
  // The options of the command line ask for the same setting, in any order.
  const asked = settingOf({ anchor: "34", difference: "0.16", densities: "regular, spacious", primary: "teal" });
  assert.deepEqual((await generate(root, asked)).css, draft.css);
  assert.deepEqual(settingOf({}), TODAY);
});

test("the heights are those of the five sizes in every density that the product has", async () => {
  const rows = ({ heights }) => Object.fromEntries(Object.entries(heights).map(([density, sizes]) => [density, SIZES.map((size) => sizes[size])]));
  assert.deepEqual(rows(await made({})), { compact: [20, 24, 32, 40, 48], regular: [24, 32, 40, 48, 56], spacious: [32, 40, 48, 56, 64] });
  assert.deepEqual(rows(await made({ anchor: 34, difference: 0.16 })), { compact: [20, 24, 28, 34, 40], regular: [24, 28, 34, 40, 44], spacious: [28, 34, 40, 44, 50] });
  const two = rows(await made({ densities: ["regular", "compact"] }));
  assert.deepEqual(Object.entries(two), [["compact", [20, 24, 32, 40, 48]], ["regular", [24, 32, 40, 48, 56]]], "from the densest one");
});

test("a density that the product does not have is in no file, and the others stay as they were", async () => {
  const [all, two, one] = await Promise.all([undefined, ["compact", "regular"], ["regular"]].map((densities) => made(densities ? { densities } : {})));
  const rules = ({ css }) => css["sizes.css"].split("\n\n").flatMap((rule) => /\[data-density="(\w+)"\]/.exec(rule)?.[1] ?? []);
  assert.deepEqual([all, two, one].map(rules), [["regular", "compact", "spacious"], ["regular", "compact"], ["regular"]]);
  assert.deepEqual([all, two, one].map(({ library }) => library.collections.density.modes), [["regular", "compact", "spacious"], ["regular", "compact"], ["regular"]]);
  for (const { css, library } of [two, one]) {
    assert.equal(css["tokens.css"], all.css["tokens.css"]);
    for (const rule of css["sizes.css"].split("\n\n")) assert.ok(all.css["sizes.css"].includes(rule.trim()));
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
  assert.deepEqual(await remarks({ danger: "rose" }, { danger: "rose" }), [], "it was so in the last revision");
  assert.deepEqual((await remarks({}, { danger: "rose" })).map(({ tone, hue }) => [tone, hue]), [["danger", "red"]], "going back is a change too");
});

test("a setting that a product may not have gives nothing", async () => {
  await assert.rejects(made({ anchor: 33, tones: { danger: "brick" } }), /^Error: anchor is 33.*\ntones\.danger is "brick"/);
});
