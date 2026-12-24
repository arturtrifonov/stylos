import test from "node:test";
import assert from "node:assert/strict";

import { fileURLToPath } from "node:url";

import { colorAt, lookErrors, readVocabulary } from "./look.mjs";
import { loadRegistry } from "./registry.mjs";
import { loadDensity } from "./version.mjs";

const root = fileURLToPath(new URL("../../", import.meta.url));
const vocabulary = readVocabulary(root);
const entries = loadRegistry(root);
const button = entries.find(({ id }) => id === "Button");

const changed = (change) => {
  const entry = structuredClone(button);
  change(entry.look, entry);
  return entry;
};

test("every look in the registry can be made, and a contract without one is left alone", () => {
  assert.ok(button.look);
  for (const entry of entries) assert.deepEqual(lookErrors(entry, vocabulary), [], entry.id);
  assert.deepEqual(lookErrors({ ...button, look: null }, vocabulary), []);
});

test("each kind of mistake in a look is named", () => {
  for (const [message, change] of [
    [/look\.colour is not a known field/, (look) => { look.colour = {}; }],
    [/look\.made_as is "link"\. Expected one of button/, (look) => { look.made_as = "link"; }],
    [/needs the variant property "tone" in api/, (look, entry) => { entry.api = entry.api.filter(({ name }) => name !== "tone"); }],
    [/look\.radius is missing/, (look) => { delete look.radius; }],
    [/look\.padding points to "object\/padding\/900"/, (look) => { look.padding = "object/padding/900"; }],
    [/look\.height points to "object\/text\/1100"/, (look) => { look.height = "object/text/1100"; }],
    [/look\.radius points to "medium"/, (look) => { look.radius = "medium"; }],
    [/look\.text_case is "uppercase" or absent/, (look) => { look.text_case = "capitals"; }],
    [/look\.parts has "tone", which is not an instance or a text property/, (look) => { look.parts.push("tone"); }],
    [/look\.parts has "leading icon" twice/, (look) => { look.parts.push("leading icon"); }],
    [/look\.parts needs exactly one text property/, (look) => { look.parts = ["leading icon"]; }],
    [/look\.icon is missing, and \.parts has an icon/, (look) => { delete look.icon; }],
    [/look\.colors needs a group for the variant "ghost"/, (look) => { delete look.colors.ghost; }],
    [/look\.colors\.link is not a value of the property "variant"/, (look) => { look.colors.link = look.colors.ghost; }],
    [/look\.colors\.base\.shade is not a known field/, (look) => { look.colors.base.shade = "text/base"; }],
    [/look\.colors\.base\.text is missing/, (look) => { delete look.colors.base.text; }],
    [/look\.colors\.base\.layer must be a whole number/, (look) => { look.colors.base.layer = "1"; }],
    [/look\.colors\.ghost\.fill_on needs a fill/, (look) => { look.colors.ghost.fill_on = ["pressed"]; }],
    [/look\.except must be a list of groups/, (look) => { look.except = "none"; }],
    [/look\.except\[0\]\.tone is "red"/, (look) => { look.except[0].tone = "red"; }],
    [/look\.except\[2\] fits everything/, (look) => { delete look.except[2].state; }],
    [/look\.except\[2\] changes nothing/, (look) => { delete look.except[2].text; }],
    [/look takes the colour "surface\/loud\/base\/default"/, (look) => { look.colors.base.fill = "surface/loud/{tone}/{state}"; }],
  ]) {
    const errors = lookErrors(changed(change), vocabulary);
    assert.ok(errors.some((error) => message.test(error)), `${message}: ${errors.join(" | ")}`);
    assert.ok(errors.every((error) => error.startsWith(`${button.file}: look`)), errors.join(" | "));
  }
});

test("a look that is not a group is an error, and not a contract without a look", () => {
  assert.deepEqual(lookErrors({ ...button, look: "button" }, vocabulary), [`${button.file}: look must be a group of fields`]);
});

test("a colour follows the variant, the tone and the state, and the last exception that fits wins", () => {
  const at = (place, variant, tone, state) => colorAt(button.look, place, { variant, tone, state });
  assert.equal(at("fill", "base", "danger", "hover"), "surface/bold/danger/hover");
  assert.equal(at("fill", "ghost", "danger", "hover"), "surface/subtle/danger/hover");
  assert.equal(at("fill", "ghost", "danger", "default"), null, "a fill that appears only on hover and active");
  assert.equal(at("border", "base", "danger", "default"), null, "a variant without a border");
  assert.equal(at("border", "outline", "danger", "default"), "border/danger");
  assert.equal(at("border", "outline", "base", "default"), "border/default");
  assert.equal(at("border", "outline", "base", "disabled"), "border/secondary", "both exceptions fit");
});

test("the sizes of a look are the properties of the component, and are written only once", () => {
  const held = loadDensity(root, entries).system.component;
  assert.deepEqual(Object.fromEntries(held.get("button")), {
    height: "object/height", padding: "object/padding/1600", gap: "gap/icon and text",
    icon: "object/icon", text: "object/text/1100", radius: "radius/medium",
  });
  assert.ok(!loadDensity(root).system.component.has("button"));

  const named = (id, family, look) => ({ id, family, look });
  assert.throws(() => loadDensity(root, [named("Label", "Label", { text: "object/text/1000" })]),
    /system\.component\.label is already in the contract of Label/);
  assert.throws(() => loadDensity(root, [named("One", "Pair", { gap: "space/100" }), named("Two", "Pair", { gap: "space/200" })]),
    /Two: look\.gap is space\/200, and another Pair has space\/100/);
});
