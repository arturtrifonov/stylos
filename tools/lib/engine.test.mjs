import test from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { runInNewContext } from "node:vm";
import { build } from "vite";
import { createEngine } from "@stylos/engine";
import { examples } from "../../apps/example/fixtures.mjs";
import { buildGenerator } from "../build-ui-generator.mjs";
import { loadSystemInputs } from "./engine-inputs.mjs";
import { resolvePrepared } from "./setting.mjs";
import { resolveRevision } from "./revision.mjs";

const root = fileURLToPath(new URL("../../", import.meta.url));
const inputs = loadSystemInputs(root);
const { revisions } = await examples();
const roundTrip = data => JSON.parse(JSON.stringify(data));

function checkColorMath(api) {
  const point = { space: "oklch", lch: [55, 0.33, 276.1] };
  const projection = api.projectColor(point);
  assert.deepEqual(roundTrip(projection.source), point);
  assert.equal(projection.inGamut, false);
  assert.equal(projection.hex, "#554eff");
  const layer = api.composite(api.projectColor("#f00", 0.5), api.projectColor("#00f", 0.5));
  assert.deepEqual(roundTrip(layer), { rgb: [2 / 3, 0, 1 / 3], alpha: 0.75 });
}

function checkPaletteEdits(engine) {
  const command = {
    kind: "edit", modes: ["light", "dark"], target: { kind: "rows", hues: ["indigo", "teal"] },
    operation: { kind: "curve", channel: "chroma", space: "oklch", operation: "shift", points: [[500, 0], [800, 0.2]] },
  };
  for (const { configuration } of revisions) {
    const report = engine.analyze(roundTrip(configuration), { aa: "block", aaa: "warn" });
    const expectedReport = inputs.engine.analyze(configuration, { aa: "block", aaa: "warn" });
    assert.ok(JSON.stringify(report) === JSON.stringify(expectedReport), "browser and installed reports match the release");
    const expected = inputs.engine.editPalette(configuration, command);
    const result = engine.editPalette(roundTrip(configuration), roundTrip(command));
    assert.deepEqual(roundTrip(result), expected);
    assert.deepEqual(engine.resolve(result.configuration), inputs.engine.resolve(expected.configuration));
    const change = { kind: "tone", tone: "base", hue: "stone", modes: ["dark"] };
    const edited = engine.editSemantics(result.configuration, roundTrip(change));
    assert.deepEqual(roundTrip(edited), inputs.engine.editSemantics(expected.configuration, change));
    assert.equal(edited.semantics.roles["border/default"].dark.ref, "palette/stone/400");
  }
}

test("the engine can use a JSON definition in an isolated browser bundle without a filesystem or a DOM", async () => {
  const bundle = await build({
    configFile: false, logLevel: "silent",
    build: {
      write: false, minify: false,
      lib: { entry: fileURLToPath(import.meta.resolve("@stylos/engine")), formats: ["iife"], name: "StylosEngine" },
    },
  });
  const [{ output: [chunk] }] = bundle;
  assert.deepEqual(chunk.imports, []);
  for (const id of chunk.moduleIds) assert.ok(id.startsWith(root + "packages/engine/src/"), id);
  const api = runInNewContext(chunk.code + "\nStylosEngine", { structuredClone });
  checkColorMath(api);
  const engine = api.createEngine(roundTrip(inputs.definition));
  checkPaletteEdits(engine);
  for (const { configuration } of revisions) {
    const result = inputs.engine.resolve(configuration);
    assert.deepEqual(engine.resolve(roundTrip(configuration)), result);
    assert.deepEqual(roundTrip(result), result);
    assert.deepEqual(result.system, inputs.definition.system);
    assert.deepEqual({ ...result.colors, tones: result.setting.tones }, configuration.colors);
  }
});

test("one prepared release reproduces independent builds in any project order", () => {
  const before = structuredClone(inputs.collections);
  for (const record of [...revisions, revisions[0]]) {
    const product = resolvePrepared(inputs, record.configuration);
    const fresh = resolveRevision(root, record);
    assert.deepEqual(product.setting, fresh.setting);
    product.collections.find(c => c.name === "font").tokens.clear();
    assert.ok(product.css === fresh.css, `CSS changed for revision ${record.revision}`);
  }
  assert.deepEqual(inputs.collections, before);
});

test("the installed JavaScript generator can reuse loaded inputs after the source files disappear", async (t) => {
  const temp = mkdtempSync(path.join(tmpdir(), "stylos-engine-"));
  t.after(() => rmSync(temp, { recursive: true, force: true }));
  const out = path.join(temp, "node_modules/@stylos/ui/dist/generator");
  const files = buildGenerator(root, out);
  assert.ok(files.every(file => !file.endsWith(".mts")));
  assert.ok(files.includes("packages/engine/src/colors/vendor/LICENSE.huetone"));
  const module = name => import(pathToFileURL(path.join(out, "tools/lib", name)));
  checkColorMath(await module("../../packages/engine/src/index.mjs"));
  const loader = await module("engine-inputs.mjs");
  const { resolvePrepared: render } = await module("setting.mjs");
  const installed = loader.loadSystemInputs(out);
  assert.deepEqual(installed.definition, inputs.definition);
  rmSync(out, { recursive: true });
  checkPaletteEdits(installed.engine);
  for (const { configuration } of revisions) {
    assert.ok(render(installed, configuration).css === resolvePrepared(inputs, configuration).css);
  }
});

test("definition, draft and result have separate ownership and density order follows the release", () => {
  const definition = roundTrip(inputs.definition);
  const engine = createEngine(definition);
  const draft = roundTrip(revisions[0].configuration);
  definition.density.available.reverse();
  draft.density.available.reverse();
  const original = structuredClone(draft);
  const first = engine.resolve(draft);
  assert.deepEqual(first.setting.densities, inputs.definition.density.available);
  first.setting.tones.primary = "red";
  first.colors.palette["teal/700"].light = "#000000";
  first.system.version = "other";
  assert.deepEqual(draft, original);
  assert.deepEqual(engine.resolve(draft), inputs.engine.resolve(revisions[0].configuration));
});

test("invalid inputs fail inside the engine before any renderer is needed", () => {
  assert.throws(() => createEngine({ ...inputs.definition, schemaVersion: 4 }), /Unsupported/);
  for (const [edit, reason] of [
    [c => { c.scale.anchor = 33; }, /anchor is 33/],
    [c => { c.density.available = ["compact"]; }, /no regular/],
    [c => { c.colors.roles["border/primary"].dark = "palette/missing/700"; }, /needs a palette step/],
    [c => { delete c.colors.palette["brick/700"]; }, /incomplete/],
    [c => { c.colors.coordinates["dark:teal/700"].lch[0] = 110; }, /out of range/],
    [c => { c.colors.palette["teal/700"].dark = "#ffffff"; }, /coordinates and HEX preview disagree for teal\/700 \(dark\)/],
    [c => { c.colors.other = {}; }, /Unknown colors.other/],
  ]) {
    const draft = structuredClone(revisions[2].configuration);
    edit(draft);
    assert.throws(() => inputs.engine.resolve(draft), reason);
  }
});
