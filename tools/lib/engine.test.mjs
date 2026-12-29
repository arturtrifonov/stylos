import test from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { runInNewContext } from "node:vm";
import { build } from "vite";
import { createEngine, previewOf } from "@stylos/engine";
import { examples } from "../../apps/example/fixtures.mjs";
import { buildGenerator } from "../build-ui-generator.mjs";
import { renderProjectCss } from "./css-output.mjs";
import { prepareFigma, renderFigma } from "./figma-library.mjs";
import { loadRegistry } from "./registry.mjs";
import { loadSystemInputs } from "./engine-inputs.mjs";
import { resolvePrepared } from "./setting.mjs";
import { resolveRevision } from "./revision.mjs";

const root = fileURLToPath(new URL("../../", import.meta.url));
const inputs = loadSystemInputs(root);
const { revisions } = await examples();
const roundTrip = data => JSON.parse(JSON.stringify(data));

function checkQueries(engine) {
  const snapshots = revisions.map(r => engine.resolve(roundTrip(r.configuration)));
  const query = engine.queries(snapshots[1]);
  const expected = inputs.engine.queries(roundTrip(snapshots[1]));
  for (const [method, target] of [
    ["trace", "regular/medium/component/button/padding"],
    ["dependents", "dark/tone/primary"],
    ["diagnose"],
    ["compare", snapshots[2]],
  ]) {
    assert.deepEqual(roundTrip(query[method](target)), roundTrip(expected[method](target)));
  }
}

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
  const draft = roundTrip(revisions[0].configuration);
  draft.scale = { anchor: 48, sizeStep: "small", spacing: 3, iconScale: 110 };
  assert.deepEqual(roundTrip(engine.resolve(draft).geometry), inputs.engine.resolve(draft).geometry);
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
  checkQueries(engine);
  for (const { configuration } of revisions) {
    const result = inputs.engine.resolve(configuration);
    assert.deepEqual(engine.resolve(roundTrip(configuration)), result);
    assert.deepEqual(roundTrip(api.previewOf(result)), previewOf(result));
    assert.deepEqual(roundTrip(result), result);
    assert.deepEqual(result.system, inputs.definition.system);
    assert.deepEqual({ ...result.colors, tones: result.setting.tones }, configuration.colors);
  }
});

test("one prepared release reproduces independent builds in any project order", () => {
  const before = structuredClone(inputs.definition);
  for (const record of [...revisions, revisions[0]]) {
    const product = resolvePrepared(inputs, record.configuration);
    const fresh = resolveRevision(root, record);
    assert.deepEqual(product.setting, fresh.setting);
    assert.ok(product.css === fresh.css, `CSS changed for revision ${record.revision}`);
    product.foundations.font = {};
    product.effects.styles = {};
  }
  assert.deepEqual(inputs.definition, before);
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
  checkQueries(installed.engine);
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
  assert.throws(() => createEngine({ ...inputs.definition, schemaVersion: 3 }), /Unsupported/);
  const incomplete = roundTrip(inputs.definition);
  delete incomplete.geometry.objects.large[48];
  assert.throws(() => createEngine(incomplete), /must cover every anchor/);
  const malformed = roundTrip(inputs.definition);
  malformed.geometry.rows["object/icon"].share = null;
  assert.throws(() => createEngine(malformed), /geometry definition/);
  for (const [edit, reason] of [
    [c => { c.scale.spacing = -4; }, /spacing is -4/],
    [c => { c.scale.spacing = 0.5; }, /spacing is 0.5/],
    [c => { c.scale.iconScale = 95; }, /iconScale is 95/],
    [c => { c.scale.iconScale = null; }, /iconScale is null/],
    [c => { c.scale.icons = {}; }, /Unknown scale.icons/],
    [c => { c.scale.anchor = 33; }, /anchor is 33/],
    [c => { c.scale.sizeStep = 0.2; }, /sizeStep is 0\.2/],
    [c => { c.scale.difference = 0.16; }, /Unknown scale.difference/],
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

test("available sizes use release order and restrict component states and text checks", () => {
  const { engine } = inputs;
  const { configuration } = revisions[0];
  const draft = sizes => ({ ...configuration, scale: { ...configuration.scale, sizes } });
  for (const bad of [null, [], "medium", ["small"], ["medium", "medium"], ["medium", "unknown"]]) {
    assert.throws(() => engine.resolve(draft(bad)), /sizes including medium/);
  }
  const subset = draft(["extra large", "medium"]);
  const system = engine.resolve(subset);
  assert.deepEqual(system.setting.sizes, ["medium", "extra large"]);
  assert.deepEqual(system.geometry.sizes, system.setting.sizes);
  assert.deepEqual(system.geometry.byDensity.regular.rows["object/height"], [40, 56]);
  assert.deepEqual(system.geometry.byDensity.regular.components["button/padding"].values, [20, 28]);
  assert.equal(engine.component("Button", {}, system).axes.size, "medium");
  assert.throws(() => engine.component("Select", { axes: { size: "large" } }, system), /Unavailable size/);
  const checks = engine.analyze(draft(["medium"])).results.filter(result => result.textRow && result.use !== "info");
  assert.ok(checks.length);
  for (const result of checks) assert.ok(result.sizes.length && result.sizes.every(cell => cell.endsWith("/medium")));
});

test("geometry carries the release rows, direct distances and component targets without renderer names", () => {
  const draft = roundTrip(revisions[0].configuration);
  const old = inputs.engine.resolve(draft);
  assert.equal(old.geometry.byDensity.regular.rows["object/icon"][2], 22);
  assert.deepEqual(inputs.engine.resolve({ ...draft, scale: { ...draft.scale, iconScale: 100 } }).geometry, old.geometry);
  assert.deepEqual(inputs.engine.resolve({ ...draft, scale: { ...draft.scale, spacing: 0 } }).geometry, old.geometry);
  assert.ok(!("textSizes" in inputs.definition.contrast));
  assert.doesNotMatch(JSON.stringify(old.geometry), /--stylos-|WIDTH_HEIGHT|FONT_SIZE/);
  const initial = roundTrip(old.geometry);
  for (const [spacing, padding, table] of [[-3,17,9], [0,20,10], [3,23,12]]) {
    for (const [iconScale, icon, clear] of [[90,20,16], [100,22,18], [110,24,20]]) {
      const { geometry } = inputs.engine.resolve({ ...draft, scale: { ...draft.scale, spacing, iconScale } });
      const { components, rows, places, insets } = geometry.byDensity.regular;
      assert.deepEqual(components["table/padding"], { target: "space/800", values: Array(5).fill(table) });
      assert.equal(components["button/padding"].values[2], padding);
      assert.equal(components["button/icon"].values[2], icon);
      assert.equal(components["input/icon secondary"].values[2], clear);
      assert.equal(rows["element/icon"][2], clear);
      assert.equal(rows["primitive/height"][2], 18);
      assert.equal(places["object/icon"][2], icon - 2);
      assert.equal(insets["object/text/1000"][2], (icon - 18) / 2);
      assert.equal(geometry.ladder[3].object, 40);
      assert.equal(geometry.ladder[3].icon, icon);
      assert.equal(geometry.rows["object/icon"].share, 55 * iconScale / 10000);
      assert.equal(components["button/radius"].values[2], inputs.definition.geometry.radii.medium);
      assert.deepEqual(rows["object/text/1000"], old.geometry.byDensity.regular.rows["object/text/1000"]);
    }
  }
  assert.deepEqual(old.geometry, initial);
  old.geometry.rows["object/height"].share = 0;
  old.geometry.byDensity.regular.rows["object/height"][0] = 0;
  assert.deepEqual(inputs.engine.resolve(draft).geometry, initial);
});

test("choosing densities preserves their geometry and contrast uses the same text rows", () => {
  const configuration = roundTrip(revisions[0].configuration);
  configuration.scale = { anchor: 48, sizeStep: "large", spacing: 3, iconScale: 110 };
  const full = inputs.engine.resolve(configuration).geometry;
  configuration.density.available = ["spacious", "regular"];
  const { geometry } = inputs.engine.resolve(configuration);
  assert.deepEqual(Object.keys(geometry.byDensity), ["regular", "spacious"]);
  assert.deepEqual(geometry.byDensity.spacious, full.byDensity.spacious);
  assert.equal(geometry.byDensity.spacious.spaces[2800], 51);
  assert.equal(geometry.byDensity.spacious.components["button/padding"].values[4], 46);
  const text = inputs.engine.analyze(configuration).results.filter(pair => pair.textRow);
  assert.ok(text.length);
  for (const pair of text) for (const cell of pair.sizes) {
    const [mode, size] = cell.split("/");
    const px = geometry.byDensity[mode].rows[pair.textRow][geometry.sizes.indexOf(size)];
    assert.equal(pair.use, px >= 24 || (pair.weight >= 700 && px * 3 >= 56) ? "largeText" : "text");
  }
});

test("a browser can render project CSS from JSON without Figma, the registry or Node", async () => {
  const [{ output: [chunk] }] = await build({
    configFile: false, logLevel: "silent",
    build: {
      write: false, minify: false,
      lib: { entry: fileURLToPath(new URL("./css-output.mjs", import.meta.url)), formats: ["iife"], name: "StylosCss" },
    },
  });
  assert.deepEqual(chunk.imports, []);
  for (const id of chunk.moduleIds) assert.doesNotMatch(id, /figma|registry|size-levels|node:|browser-external/);
  const api = runInNewContext(chunk.code + "\nStylosCss");
  for (const { configuration } of revisions) {
    const system = roundTrip(inputs.engine.resolve(configuration));
    const css = api.renderProjectCss(system, roundTrip(inputs.cssMetadata));
    assert.ok(css === resolvePrepared(inputs, configuration).css);
  }
});

test("preview and Figma consume a resolved draft without requesting CSS or reopening the release", () => {
  const prepared = prepareFigma(root, loadRegistry(root));
  for (const { configuration } of revisions) {
    const product = resolvePrepared({
      engine: inputs.engine,
      get cssMetadata() { throw new Error("CSS was requested"); },
    }, configuration);
    const preview = previewOf(product);
    const library = renderFigma(product, prepared);
    const { color, font, radius, border } = library.collections;
    assert.equal(preview.heights.regular.medium, product.setting.anchor);
    assert.equal(font.variables["family/normal"].values[0], preview.foundations.font["family/normal"].value);
    assert.equal(radius.variables.medium.values[0], preview.foundations.radius.medium.value);
    assert.equal(border.variables["width/normal"].values[0], preview.foundations.border["width/normal"].value);
    for (const [path, pair] of Object.entries(preview.semantics.roles)) {
      for (const [i, mode] of color.modes.entries()) {
        const { alpha, value, ref } = pair[mode];
        const shown = color.variables[path].values[i];
        if (alpha !== 1) assert.equal(shown, `${value}@${alpha}`);
        else {
          const [target, step] = shown.split(":");
          assert.equal(target, `palette.${mode}`);
          assert.equal("palette/" + step, ref);
          assert.equal(library.collections[target].variables[step].values[0], value);
        }
      }
    }
  }
});

test("the adapters follow resolved layer order and measurements even when source tokens differ", () => {
  const system = roundTrip(inputs.engine.resolve(revisions[0].configuration));
  const layers = system.effects.elevations.find(({ level }) => level === 2).layers;
  assert.deepEqual(layers.map(layer => layer.color.ref), ["color/shadow/base", "color/shadow/base", "color/shadow/primary"]);
  layers[1].blur = 31;
  const css = renderProjectCss(system, inputs.cssMetadata);
  const library = renderFigma(system, prepareFigma(root, []));
  assert.match(css, /--stylos-shadow-elevation-2:[^;]*31px/);
  assert.equal(library.shadows["elevation/2"][1].blur, 31);
  assert.equal(previewOf(system).effects.elevations[1].layers[1].blur, 31);
  const definition = roundTrip(inputs.definition);
  delete definition.foundations.effect["shadow/spread/level-2"];
  assert.throws(() => createEngine(definition), /no matching shadow\/spread/);
});
