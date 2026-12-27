import test from "node:test";
import assert from "node:assert/strict";

import { fileURLToPath } from "node:url";

import { colorAt, lookErrors, readVocabulary } from "./look.mjs";
import { loadRegistry } from "./registry.mjs";
import { loadDensity } from "./version.mjs";

const root = fileURLToPath(new URL("../../", import.meta.url));
const vocabulary = readVocabulary(root);
const entries = loadRegistry(root);
const [button, inner, label, field, select, option, list] = ["Button", "Button Inner", "Label", "Input Text", "Select", "Dropdown Item Default", "Dropdown"].map((id) => entries.find((entry) => entry.id === id));

const changed = (change, from = button) => {
  const entry = structuredClone(from);
  change(entry.look, entry);
  return entry;
};
/** Every change gives an error that says so, and all errors name the contract. */
const named = (from, mistakes) => {
  for (const [message, change] of mistakes) {
    const errors = lookErrors(changed(change, from), vocabulary);
    assert.ok(errors.some((error) => message.test(error)), `${message}: ${errors.join(" | ")}`);
    assert.ok(errors.every((error) => error.startsWith(`${from.file}: look`)), errors.join(" | "));
  }
};

test("every look in the registry can be made, and a contract without one is left alone", () => {
  for (const entry of [button, inner, label, field, select, option, list]) assert.ok(entry.look, entry.id);
  for (const entry of entries) assert.deepEqual(lookErrors(entry, vocabulary), [], entry.id);
  assert.deepEqual(lookErrors({ ...button, look: null }, vocabulary), []);
});

test("each kind of mistake in a look is named", () => {
  named(button, [
    [/look\.colour is not a known field/, (look) => { look.colour = {}; }],
    [/look\.made_as is "link"\. Expected one of button, icon button, inner button, label, text field, select, option, list/, (look) => { look.made_as = "link"; }],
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
    [/look\.label is not a known field/, (look) => { look.label = "Label"; }],
    [/look\.except\[0\]\.validation is not a known field/, (look) => { look.except[0].validation = "error"; }],
  ]);
});

test("a label and a text field have mistakes of their own", () => {
  named(label, [
    [/look\.height is not a known field/, (look) => { look.height = "object/height"; }],
    [/look\.text_secondary points to "space\/100"/, (look) => { look.text_secondary = "space/100"; }],
    [/look\.parts needs exactly 2 text properties/, (look) => { look.parts.pop(); }],
    [/look\.colors\.marker is missing/, (look) => { delete look.colors.marker; }],
    [/look\.colors\.layer is not a known field/, (look) => { look.colors.layer = 1; }],
    [/look\.colors must be a group of fields/, (look) => { look.colors = "text/base"; }],
    [/look\.except\[0\]\.validation is "wrong"/, (look) => { look.except[0].validation = "wrong"; }],
    [/look\.except\[0\]\.tone is not a known field/, (look) => { look.except[0].tone = "danger"; }],
  ]);
  named(field, [
    [/needs the variant property "validation" in api/, (look, entry) => { entry.api = entry.api.filter(({ name }) => name !== "validation"); }],
    [/look\.label is "Tag", which is not in the list `uses`/, (look) => { look.label = "Tag"; }],
    [/look\.icon_secondary is missing/, (look) => { delete look.icon_secondary; }],
    [/look\.parts needs "value"/, (look) => { look.parts = look.parts.filter((name) => name !== "value"); }],
    [/look\.parts needs "validation"/, (look) => { look.parts = look.parts.filter((name) => name !== "validation"); }],
    [/look\.icon is missing, and \.parts has an icon/, (look) => { delete look.icon; }],
    [/look\.marks must be a group/, (look) => { look.marks = "error"; }],
    [/look\.marks\.wrong is not a known field/, (look) => { look.marks.wrong = "error"; }],
    [/look\.marks has the icon "bang", which is not registered/, (look) => { look.marks.error = "bang"; }],
    [/look gives the mark of "error" no colour for mark_fill/, (look) => { delete look.except[0].mark_fill; }],
    [/look\.colors\.layer must be a whole number/, (look) => { delete look.colors.layer; }],
    [/look\.except\[3\]\.state is "active"/, (look) => { look.except[3].state = "active"; }],
    [/look takes the colour "border\/loud"/, (look) => { look.except[3].border = "border/loud"; }],
  ]);
});

test("a select and the button inside it have mistakes of their own", () => {
  named(inner, [
    [/look\.height is missing/, (look) => { delete look.height; }],
    [/look\.icon is not a known field/, (look) => { look.icon = "object/icon"; }],
    [/look\.parts is not a known field/, (look) => { look.parts = ["icon"]; }],
    [/look\.colors\.border is not a known field/, (look) => { look.colors.border = "border/default"; }],
    [/look\.except\[0\]\.state is "off"/, (look) => { look.except[0].state = "off"; }],
    [/look takes the colour "surface\/loud\/base\/hover"/, (look) => { look.colors.fill = "surface/loud/base/{state}"; }],
  ]);
  named(select, [
    [/look\.clear is missing/, (look) => { delete look.clear; }],
    [/look\.clear is "Tag", which is not in the list `uses`/, (look) => { look.clear = "Tag"; }],
    [/look\.list is "Table", which is not in the list `uses`/, (look) => { look.list = "Table"; }],
    [/look\.parts needs "clear"/, (look) => { look.parts = look.parts.filter((name) => name !== "clear"); }],
    [/look\.parts needs "arrow"/, (look) => { look.parts.pop(); }],
    [/look\.marks\.arrow is missing/, (look) => { delete look.marks.arrow; }],
    [/look\.marks\.clear is missing/, (look) => { delete look.marks.clear; }],
    [/look\.marks\.open is not a known field/, (look) => { look.marks.open = "close"; }],
    [/look\.marks has the icon "cross", which is not registered/, (look) => { look.marks.clear = "cross"; }],
    [/look gives the mark of "warning" no colour for mark/, (look) => { delete look.except[1].mark; }],
    [/look\.icon_secondary points to "gap\/icon and text"/, (look) => { look.icon_secondary = "gap/icon and text"; }],
  ]);
});

test("an option and a list have mistakes of their own", () => {
  named(option, [
    [/needs the variant property "is selected" in api/, (look, entry) => { entry.api = entry.api.filter(({ name }) => name !== "is selected"); }],
    [/look\.line_gap is missing/, (look) => { delete look.line_gap; }],
    [/look\.padding_block points to "object\/height"/, (look) => { look.padding_block = "object/height"; }],
    [/look\.parts needs "is selected"/, (look) => { look.parts.pop(); }],
    [/look\.marks\.yes is not a known field/, (look) => { look.marks.yes = "check"; }],
    [/look\.marks has the icon "tick", which is not registered/, (look) => { look.marks.true = "tick"; }],
    [/look\.except\[0\]\.is selected is "yes"/, (look) => { look.except[0]["is selected"] = "yes"; }],
    [/look takes the colour "surface\/subtle\/loud\/hover"/, (look) => { look.except[0].fill = "surface/subtle/loud/{state}"; }],
  ]);
  named(list, [
    [/look\.option is "Tag", which is not in the list `uses`/, (look) => { look.option = "Tag"; }],
    [/look\.visible_options must be a number from 1/, (look) => { look.visible_options = "6.5"; }],
    [/look\.padding points to "object\/padding\/350"/, (look) => { look.padding = "object/padding/350"; }],
    [/look\.colors\.divider is missing/, (look) => { delete look.colors.divider; }],
    [/look\.parts is not a known field/, (look) => { look.parts = ["content slot"]; }],
    [/look\.colors\.layer must be a whole number/, (look) => { delete look.colors.layer; }],
  ]);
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
  assert.equal(held.get("label").get("text secondary"), "object/text/800");
  assert.equal(held.get("input").get("label padding"), "space/100", "Input Text and Select share this measurement group");
  assert.deepEqual(Object.fromEntries(held.get("dropdown")), {
    padding: "object/padding/300", "padding end": "object/padding/1000", "band padding": "object/padding/1000",
    "band gap": "gap/components", "back padding": "object/padding/700", radius: "radius/medium",
  });
  assert.equal(held.get("dropdown item").get("padding"), "object/padding/700", "the option keeps its published binding");
  assert.deepEqual([...loadDensity(root).system.component.keys()], ["table"]);

  const entry = (id, family, look) => ({ id, family, look });
  assert.throws(() => loadDensity(root, [entry("Table", "Table", { padding: "space/800" })]),
    /system\.component\.table is already in the contract of Table/);
  const pair = loadDensity(root, [entry("One", "Pair", { gap: "space/100" }), entry("Two", "Pair", { gap: "space/200" })]);
  assert.equal(pair.system.component.get("one").get("gap"), "space/100");
  assert.equal(pair.system.component.get("two").get("gap"), "space/200");
  assert.throws(() => loadDensity(root, [
    entry("Input Text", "Input", { gap: "space/100" }), entry("Select", "Input", { gap: "space/200" }),
  ]), /Select: look\.gap is space\/200, and another contract in input has space\/100/);
});

test("without variants the colours are one group, and an exception may take a colour away", () => {
  const text = (state, validation) => ["text", "marker", "text_secondary"].map((place) => colorAt(label.look, place, { state, validation }));
  assert.deepEqual(text("default", "off"), ["text/base", "text/primary", "text/secondary"]);
  assert.deepEqual(text("default", "error"), ["text/base", "text/primary", "text/danger"]);
  assert.deepEqual(text("disabled", "error"), ["text/disabled", null, "text/disabled"], "a disabled label has no mark, whatever the check says");

  const border = (state, validation) => colorAt(field.look, "border", { state, validation });
  assert.deepEqual([border("default", "off"), border("default", "warning"), border("hover", "warning"), border("focus", "off")],
    ["border/default", "border/warning", "border/primary", "border/primary"]);
  assert.equal(colorAt(field.look, "mark", { state: "default", validation: "off" }), null);
  assert.equal(colorAt(field.look, "mark", { state: "hover", validation: "error" }), "border/danger", "the mark keeps its colour under the pointer");
});
