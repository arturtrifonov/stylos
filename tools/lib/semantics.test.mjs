import test from "node:test";
import assert from "node:assert/strict";
import { fileURLToPath } from "node:url";
import { loadSystemInputs } from "./engine-inputs.mjs";
import { defaultProject, openProject, publishRevision, saveRevision, migrateDraft } from "./project.mjs";
import { resolveRevision } from "./revision.mjs";
import { resolvePrepared } from "./setting.mjs";

const root = fileURLToPath(new URL("../../", import.meta.url));
const inputs = loadSystemInputs(root);
const { engine } = inputs;
const start = defaultProject(root).draft.configuration;
const json = value => JSON.parse(JSON.stringify(value));
const both = ["light", "dark"];
const normal = "surface/bold/primary/default";
const hover = "surface/bold/primary/hover";
const disabled = "surface/bold/primary/disabled";
const edit = (config, action, modes = ["dark"]) => engine.editSemantics(config, { modes, ...action });
const bind = (config, path, binding, modes) => edit(config, { kind: "bind", paths: [path], binding }, modes).configuration;
const tone = (config, tone, hue, modes) => edit(config, { kind: "tone", tone, hue }, modes);

test("Base controls neutral roles, disabled colours and disabled templates, leaving mono and named hues alone", () => {
  const { semantics: { roles }, configuration } = tone(start, "base", "stone");
  assert.deepEqual(configuration.colors.tones.base, { light: "slate", dark: "stone" });
  assert.equal(roles["border/default"].dark.ref, "palette/stone/400");
  assert.equal(roles["text/secondary"].light.ref, "palette/slate/800");
  assert.equal(roles["text/secondary"].dark.ref, "palette/stone/800");
  assert.equal(roles[disabled].dark.ref, "palette/stone/200");
  assert.equal(roles["surface/bold/special/teal/disabled"].dark.ref, "palette/stone/200");
  assert.equal(roles["text/special/slate"].dark.ref, "palette/slate/800");
  assert.equal(roles["background/base"].dark.ref, "palette/mono/black");
  assert.equal(roles["shadow/base"].dark.ref, "palette/mono/black");
  assert.equal(roles[normal].dark.ref, "palette/indigo/700");
});

test("inherited, tone-relative and equal fixed choices remain distinct after saving, changing a tone and resetting", () => {
  const project = defaultProject(root);
  const fixed = bind(start, normal, "palette/indigo/700");
  project.draft.configuration = bind(fixed, hover, "tone/600", both);
  const saved = openProject(json(saveRevision(root, project)));
  assert.equal(saved.revisions[0].version, 3);
  const changed = tone(saved.revisions[0].configuration, "primary", "teal", both);
  const { roles } = changed.semantics;
  assert.equal(roles[normal].light.ref, "palette/teal/700");
  assert.equal(roles[normal].dark.ref, "palette/indigo/700");
  assert.equal(roles[normal].dark.tone, null);
  assert.equal(roles[hover].dark.ref, "palette/teal/600");
  assert.equal(roles[hover].dark.tone, "primary");
  const reset = edit(changed.configuration, { kind: "reset", paths: [normal, hover] });
  assert.equal(reset.semantics.roles[normal].dark.ref, "palette/teal/700");
  assert.equal(reset.semantics.roles[hover].dark.ref, "palette/teal/800");
  assert.equal(reset.semantics.roles[hover].light.ref, "palette/teal/600");
  assert.equal(saved.revisions[0].configuration.colors.tones.primary, "indigo");
});

test("bulk shifts use actual neighbours and mode direction, and protect individual choices", () => {
  const withStep = engine.editPalette(start, { kind: "addStep", step: 750, space: "oklch" }).configuration;
  const fixed = bind(withStep, hover, "palette/blue/800");
  const shift = { kind: "shift", direction: "lighter", paths: [normal, hover], count: 1 };
  const result = edit(fixed, shift, both);
  assert.deepEqual(result.configuration.colors.roles[normal], { light: "tone/600", dark: "tone/750" });
  assert.deepEqual(result.configuration.colors.roles[hover], { light: "tone/750", dark: "palette/blue/800" });
  assert.deepEqual(result.skipped, ["dark:" + hover]);
  const moved = edit(fixed, { ...shift, includeOverrides: true });
  assert.equal(moved.semantics.roles[hover].dark.ref, "palette/blue/900");
  const copied = edit(fixed, { kind: "copySteps", from: "danger", to: "primary" }, both);
  assert.deepEqual(copied.configuration.colors.roles[normal], { light: "tone/600", dark: "tone/700" });
  assert.equal(copied.semantics.roles[hover].dark.ref, "palette/blue/800");
  assert.equal(copied.semantics.roles["text/primary"].light.ref, "palette/indigo/700");
});

test("a new hue takes the same special template and template reset follows each mode", () => {
  const added = engine.editPalette(start, { kind: "addHue", hue: "brand", from: "teal" }).configuration;
  const template = "text/special/{hue}";
  const custom = bind(added, template, "palette/{hue}/600");
  const { roles } = engine.resolve(custom).semantics;
  assert.equal(roles["text/special/brand"].dark.ref, "palette/brand/600");
  assert.equal(roles["text/special/brand"].light.ref, "palette/brand/700");
  assert.equal(roles["text/special/blue"].dark.ref, "palette/blue/600");
  assert.equal(roles["text/special/brand"].dark.template, template);
  assert.deepEqual(edit(custom, { kind: "reset", paths: [template] }).configuration, added);
  assert.throws(() => bind(added, template, "palette/teal/500"), /own hue/);
  assert.throws(() => bind(added, "text/special/brand", "palette/brand/600"), /editable role/);
});

test("independent tone, shadow and focus choices reach the same CSS and Figma publication", async () => {
  const project = defaultProject(root);
  const split = tone(start, "primary", "teal");
  assert.equal(split.semantics.focus.light.value, "#3730a3");
  assert.equal(split.semantics.focus.dark.ref, "palette/teal/800");
  assert.equal(engine.resolve(start).semantics.focus.dark.value, "#c7d2fe");
  const focus = bind(split.configuration, "focus/primary", "tone/600");
  const result = edit(focus, { kind: "opacity", paths: ["focus/primary", "shadow/primary"], value: 0.35 });
  project.draft.configuration = result.configuration;
  const { output } = await publishRevision(root, saveRevision(root, project));
  const variables = output.library.collections.color.variables;
  const teal = start.colors.palette["teal/600"].dark;
  assert.equal(variables["focus/primary"].values[1], teal + "@0.35");
  assert.equal(variables["focus/primary"].values[0], "#3730a3@0.16");
  assert.equal(variables["shadow/primary"].values[1], start.colors.palette["teal/50"].dark + "@0.35");
  assert.deepEqual(variables[normal].values, ["palette.light:indigo/700", "palette.dark:teal/700"]);
  assert.match(output.css, /--stylos-color-shadow-primary: color-mix\(in srgb, var\(--stylos-palette-dark-teal-50\) 35%, transparent\)/);
  assert.ok(output.css.includes(`rgb(${teal.slice(1).match(/../g).map(d => parseInt(d, 16)).join(" ")} / 0.35)`));
  assert.equal(output.library.settings.tones.primary, "light indigo / dark teal");
  const reset = edit(result.configuration, { kind: "reset", paths: ["focus/primary", "shadow/primary"] });
  assert.deepEqual(reset.configuration, split.configuration);
});

test("failed groups leave the draft intact and reject invalid paths, steps, modes and opacity", () => {
  const original = json(start);
  for (const action of [
    { kind: "tone", tone: "base", hue: "mono" }, { kind: "tone", tone: "missing", hue: "teal" },
    { kind: "bind", paths: [normal, "missing"], binding: "tone/500" },
    { kind: "bind", paths: [normal], binding: "tone/555" },
    { kind: "bind", paths: ["background/base"], binding: "tone/500" },
    { kind: "shift", paths: [hover, normal], direction: "lighter", count: 10 },
    { kind: "opacity", paths: ["shadow/base", normal], value: 0.3 },
    { kind: "opacity", paths: ["shadow/base"], value: -1 },
    { kind: "reset", paths: [normal], modes: ["sepia"] },
  ]) assert.throws(() => edit(start, action));
  assert.deepEqual(start, original);
});

test("version 1 migration keeps the appearance, reports ambiguous bindings and preserves pinned history", () => {
  const project = defaultProject(root);
  const fixed = bind(tone(start, "primary", "teal", both).configuration, hover, "palette/teal/700");
  const configuration = bind(fixed, "text/special/{hue}", "palette/{hue}/500");
  const preview = resolvePrepared(inputs, configuration);
  const legacy = json(configuration);
  delete legacy.colors.tones.base;
  delete legacy.colors.opacity;
  delete legacy.colors.focus;
  for (const [path, pair] of Object.entries(legacy.colors.roles)) {
    for (const mode of both) pair[mode] = preview.semantics.roles[path][mode].ref;
  }
  legacy.colors.specialScale = preview.semantics.specialScale;
  const old = json(saveRevision(root, project).revisions[0]);
  old.version = 1;
  old.configuration = legacy;
  assert.ok(resolveRevision(root, old).css === preview.css);
  old.system.build = "a".repeat(64);
  assert.throws(() => resolveRevision(root, old), /matching build/);
  const restored = openProject({ ...project, latestRevision: 1, publishedRevision: 1, revisions: [old],
    draft: { ...project.draft, baseRevision: 1, configuration: legacy, system: old.system } });
  const { draft, report } = migrateDraft(root, restored);
  assert.ok(report.assumedInherited.includes("dark:" + normal));
  assert.ok(report.fixed.includes("dark:" + hover));
  assert.equal(draft.configuration.colors.roles[hover].dark, "palette/teal/700");
  const saved = saveRevision(root, { ...restored, draft });
  assert.equal(saved.publishedRevision, 1);
  assert.equal(saved.revisions[0].version, 1);
  assert.equal(saved.revisions[1].version, 3);
  assert.ok(resolveRevision(root, saved.revisions[1]).css === preview.css);
  assert.throws(() => engine.migrateV1(configuration));
});
