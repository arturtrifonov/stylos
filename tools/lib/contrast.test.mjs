import test from "node:test";
import assert from "node:assert/strict";
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { assessContrast, compareContrast, contrastPair, contrastReport, measureContrast,
  nearestContrastStep, paletteContrast, projectColor } from "@stylos/engine";
import { textUse } from "../../packages/engine/src/colors/diagnostics.mts";
import { runProject } from "../project.mjs";
import { loadSystemInputs } from "./engine-inputs.mjs";
import { defaultProject, openProject } from "./project.mjs";

const root = fileURLToPath(new URL("../../", import.meta.url));
const { engine } = loadSystemInputs(root);
const start = defaultProject(root).draft.configuration;
const system = engine.resolve(start);
const surface = "surface/bold/primary/default";
const changed = engine.editSemantics(start, {
  kind: "bind", modes: ["dark"], paths: [surface], binding: "palette/indigo/200",
}).configuration;
const button = row => row.component === "Button" && row.surface === surface && row.mode === "dark" && row.use === "text";
const strict = { aa: "block", aaa: "block" };

test("WCAG thresholds use unrounded ratios, actual font metrics and only applicable criteria", () => {
  const statuses = (ratio, use) => assessContrast(ratio, use).map(c => c.status);
  assert.deepEqual(statuses(4.4999, "text"), ["fail", "fail"]);
  assert.deepEqual(statuses(4.5, "text"), ["pass", "fail"]);
  assert.deepEqual(statuses(7, "text"), ["pass", "pass"]);
  assert.deepEqual(statuses(3, "largeText"), ["pass", "fail"]);
  assert.deepEqual(statuses(4.5, "largeText"), ["pass", "pass"]);
  assert.deepEqual(statuses(3, "nonText"), ["pass"]);
  assert.deepEqual(statuses(2, "conditional"), ["warning"]);
  assert.deepEqual(statuses(1, "info"), []);
  assert.equal(textUse(23.99, 450), "text");
  assert.equal(textUse(24, 450), "largeText");
  assert.equal(textUse(56 / 3, 700), "largeText");
  assert.equal(textUse(18.66, 700), "text");
  assert.throws(() => assessContrast(NaN, "text"), /ratio/);
});

test("composite each layer before measuring, with no implicit backdrop", () => {
  const ink = projectColor("#000", 0.5), paper = projectColor("#fff"), wash = projectColor("#fff", 0.5);
  assert.equal(measureContrast(ink, paper).toFixed(3), "3.977");
  assert.equal(measureContrast(ink, wash), null);
  assert.equal(measureContrast(ink, wash, wash), null);
  assert.equal(measureContrast(ink, wash, paper), measureContrast(ink, paper));
  const pair = { foreground: ink, background: wash, use: "text" };
  assert.equal(contrastPair(system, "light", pair).status, "requires-context");
  assert.equal(contrastPair(system, "light", { ...pair, backdrop: "#fff" }).ratio, measureContrast(ink, paper));
  assert.throws(() => contrastPair(system, "dark", { ...pair, foreground: "text/missing" }), /Unknown colour/);
});

test("a palette search preserves opacity and considers inserted steps without editing the pair", () => {
  const pair = { foreground: "text/inverted", background: "palette/indigo/200", use: "text" };
  const suggestion = nearestContrastStep(system, "dark", pair, "background", "aa");
  assert.equal(suggestion.path, "indigo/400");
  assert.ok(suggestion.ratio >= 4.5);
  assert.equal(pair.background, "palette/indigo/200");
  const extra = engine.editPalette(start, { kind: "addStep", step: 375, space: "oklch" }).configuration;
  const amended = engine.resolve(extra);
  const matrix = paletteContrast(amended, "dark", pair, "background");
  assert.equal(matrix.length, Object.keys(amended.colors.palette).length);
  assert.ok(matrix.some(row => row.path === "indigo/375"));
  const translucent = { ...pair, foreground: projectColor("#000", 0.1) };
  assert.ok(paletteContrast(system, "dark", translucent, "foreground").every(row => row.ratio < 3));
  assert.equal(nearestContrastStep(system, "dark", { ...pair, background: null }, "foreground", "aa"), null);
});

test("all nine policies keep the evidence and collapse notifications to the strongest enabled action", () => {
  const levels = ["off", "warn", "block"];
  const low = engine.analyze(changed).results.find(button);
  for (const aa of levels) for (const aaa of levels) {
    for (const ratio of [low.ratio, 5, 7]) {
      const row = { ...low, ratio, checks: assessContrast(ratio, "text") };
      const report = contrastReport([row], { aa, aaa });
      const expected = ratio >= 7 ? "off" : ratio >= 4.5 ? aaa : levels[Math.max(levels.indexOf(aa), levels.indexOf(aaa))];
      assert.equal(report.blocked, expected === "block");
      assert.equal(report.notices.length, Number(expected !== "off"));
      assert.equal(report.notices[0]?.action ?? "off", expected);
      assert.equal(report.results[0].checks.length, 2);
      for (const check of report.notices[0]?.checks ?? []) assert.notEqual(report.policy[check.level], "off");
    }
  }
  assert.throws(() => contrastReport([], { aa: "off", aaa: "error" }), /contrast.aaa/);
  assert.throws(() => contrastReport([], { ...strict, other: "block" }), /Unknown/);
});

test("a dark binding alone changes both semantic and button findings, including the trace and size groups", () => {
  const before = engine.analyze(start).results;
  const after = engine.analyze(changed).results;
  const row = after.find(button);
  assert.equal(before.find(button).ratio.toFixed(2), "10.19");
  assert.equal(row.ratio.toFixed(2), "2.80");
  assert.equal(row.background.binding, "palette/indigo/200");
  assert.equal(row.foreground.ref, "palette/slate/25");
  assert.ok(row.sizes.includes("regular/medium"));
  assert.ok(after.some(r => r.component === "Button" && r.surface === surface && r.use === "largeText" && r.sizes.length));
  assert.ok(after.some(r => !r.component && r.surface === surface && r.ratio === row.ratio));
  assert.equal(new Set(after.map(r => r.id)).size, after.length);
  assert.deepEqual(after.filter(r => r.mode === "light"), before.filter(r => r.mode === "light"));
  const changes = (a, b) => compareContrast(a, b).filter(r => r.id === row.id).map(r => r.change);
  assert.deepEqual(changes(before, after), ["new", "new"]);
  assert.deepEqual(changes(after, before), ["fixed", "fixed"]);
  assert.deepEqual(changes(after, after), ["existing", "existing"]);
  row.at.variant = "mutated";
  assert.equal(engine.analyze(changed).results.find(button).at.variant, "base");
});

test("known parents, transparent states, expanded hues and conditional cues stay distinct", () => {
  const config = engine.editPalette(start, { kind: "addHue", hue: "brand", from: "indigo" }).configuration;
  const { results } = engine.analyze(config, strict);
  const ghost = results.find(r => r.at?.variant === "ghost" && r.at.state === "default" && r.mode === "light");
  assert.equal(ghost.status, "requires-context");
  const known = engine.analyze(config, strict, { light: "background/base" }).results.find(r => r.id === ghost.id);
  assert.ok(known.ratio >= 1);
  assert.equal(compareContrast([known], [ghost])[0].change, "requires-context");
  assert.ok(results.some(r => r.at?.parent === "Dropdown" && r.at.state === "default" && r.surface === "background/base"));
  assert.ok(results.some(r => r.ink === "text/special/brand" && r.surface === "background/special/brand"));
  assert.ok(results.some(r => r.part === "halo" && r.foreground.layer.alpha < 1));
  const inactive = results.filter(r => r.at?.state === "disabled");
  assert.ok(inactive.length && inactive.every(r => r.status === "info"));
  assert.equal(contrastReport([...inactive, ghost], strict).notices.length, 0);
  const boundary = results.find(r => r.use === "conditional" && r.checks[0]?.status === "warning");
  assert.equal(contrastReport([boundary], strict).notices[0].action, "warn");
});

test("changing project policy preserves drafts and locks, and only blocks publication", async t => {
  const parent = mkdtempSync(path.join(tmpdir(), "stylos-contrast-"));
  t.after(() => rmSync(parent, { recursive: true, force: true }));
  const dir = path.join(parent, "project");
  const warnings = [];
  const run = (command, ...args) => runProject([command, dir, ...args], message => warnings.push(message));
  const read = file => JSON.parse(readFileSync(path.join(dir, file), "utf8"));
  const draft = await run("init");
  const { contrast, ...legacy } = read("project.json");
  assert.deepEqual(openProject(legacy).contrast, { aa: "warn", aaa: "off" });
  assert.throws(() => openProject({ ...legacy, contrast: null }), /contrast/);
  await run("save");
  await run("publish");
  assert.equal(warnings.length, 1);
  const lock = read("published/1/stylos.lock.json");
  assert.ok(!Object.hasOwn(lock, "contrast"));
  writeFileSync(draft, JSON.stringify({ ...read("draft.json"), configuration: changed }));
  await run("contrast", "off", "block");
  await assert.rejects(run("contrast", "warn", "invalid"), /contrast.aaa/);
  assert.deepEqual(read("project.json").contrast, { aa: "off", aaa: "block" });
  const report = JSON.parse(await run("analyze"));
  assert.equal(report.baseline, 1);
  assert.ok(report.changes.some(c => c.id === report.results.find(button).id && c.change === "new"));
  assert.ok(report.blocked && report.notices.every(n => n.checks.every(c => c.level === "aaa")));
  await run("save");
  await assert.rejects(run("publish"), /Publication blocked.*AAA.*contrast-enhanced/);
  assert.equal(read("project.json").publishedRevision, 1);
  assert.equal(existsSync(path.join(dir, "published/2")), false);
  await run("contrast", "off", "off");
  await run("publish", "2");
  assert.equal(warnings.length, 1);
  assert.equal(read("project.json").latestRevision, 2);
  assert.deepEqual(read("published/1/stylos.lock.json"), lock);
  const silent = JSON.parse(await run("analyze", "2", "1"));
  assert.deepEqual(silent.notices, []);
  assert.deepEqual(silent.changes, report.changes);
});
