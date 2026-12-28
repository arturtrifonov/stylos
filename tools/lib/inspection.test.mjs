import test from "node:test";
import assert from "node:assert/strict";
import { fileURLToPath } from "node:url";
import { loadSystemInputs } from "./engine-inputs.mjs";
import { defaultProject } from "./project.mjs";
import { resolvePrepared } from "./setting.mjs";
import { createEngine } from "@stylos/engine";

const root = fileURLToPath(new URL("../../", import.meta.url));
const { engine, definition } = loadSystemInputs(root);
const draft = defaultProject(root).draft.configuration;
const base = engine.resolve(draft);
const query = engine.queries(base);
const path = "surface/bold/primary/default";
const role = "dark/color/" + path;
const use = "dark/use/Button|state=default|tone=primary|variant=base|text/surface";
const check = "contrast/Button|state=default|tone=primary|variant=base|text|dark|text";
const ids = result => result.nodes.map(n => n.id);
const edit = (action, from = draft) => engine.editSemantics(from, { modes: ["dark"], ...action }).configuration;
const bind = binding => edit({ kind: "bind", paths: [path], binding });
const scaled = scale => engine.resolve({ ...draft, scale: { ...draft.scale, ...scale } });

test("colour sources are mode-specific, include real uses and never imply complete component coverage", () => {
  const { node, coverage } = query.inspect(role);
  assert.deepEqual(node.value, { hex: "#b2bff8", alpha: 1 });
  assert.equal(node.binding, "inherit");
  assert.deepEqual(node.sources, ["dark/palette/indigo/700", "dark/tone/primary"]);
  const upstream = ids(query.trace(check));
  for (const id of [role, use, ...node.sources, "regular/medium/row/object/text/1100", "font/weight/emphasis"]) {
    assert.ok(upstream.includes(id), id);
    assert.ok(ids(query.dependents(id)).includes(check), id);
  }
  const uses = ids(query.dependents("dark/palette/indigo/700"));
  assert.equal(uses.length, new Set(uses).size);
  assert.ok(!uses.some(id => id.includes("light")));
  assert.ok(coverage.partial && coverage.colorComponents.includes("Button"));
  assert.ok(coverage.geometryFamilies.includes("table") && !coverage.colorComponents.includes("table"));
  assert.throws(() => query.inspect("dark/color/missing"), /Unknown inspection address/);
  const count = coverage.colorComponents.length;
  node.sources.length = 0;
  coverage.colorComponents.pop();
  assert.equal(query.inspect(role).node.sources.length, 2);
  assert.equal(query.trace(use).coverage.colorComponents.length, count);
});

test("a literal matching a palette cell has no implicit binding to that cell", () => {
  const release = structuredClone(definition);
  release.contrast.pairs.push({ component: "Sample", part: "literal", ink: "#b2bff8", surface: "#000000", use: "text" });
  const reader = createEngine(release);
  const q = reader.queries(reader.resolve(draft));
  const address = "dark/use/Sample|literal/ink";
  assert.deepEqual(q.inspect(address).node.sources, []);
  assert.ok(!ids(q.dependents("dark/palette/indigo/700")).includes(address));
  assert.ok(ids(q.trace("contrast/Sample|literal|dark|text")).includes(address));
});

test("pinning the inherited step changes a binding today and removes the tone dependency for future edits", () => {
  const pinned = bind("palette/indigo/700");
  const snapshot = engine.resolve(pinned);
  const { changes, diagnostics } = query.compare(snapshot);
  assert.deepEqual(changes.map(c => [c.id, c.kinds]), [[role, ["binding"]]]);
  assert.deepEqual(diagnostics, []);
  const after = engine.queries(snapshot);
  assert.ok(!ids(after.dependents("dark/tone/primary")).includes(role));
  assert.ok(ids(after.dependents("dark/palette/indigo/700")).includes(use));
  const move = from => engine.resolve(edit({ kind: "tone", tone: "primary", hue: "teal" }, from));
  assert.ok(query.compare(move(draft)).changes.some(c => c.id === use && c.kinds.includes("value")));
  assert.ok(!after.compare(move(pinned)).changes.some(c => c.id === use));
});

test("templates, focus, opacity and cumulative shadows preserve their own dependencies", () => {
  assert.ok(ids(query.trace("dark/color/text/special/teal")).includes("dark/template/text/special/{hue}"));
  assert.ok(ids(query.dependents("light/tone/base")).includes("light/color/surface/bold/special/teal/disabled"));
  assert.ok(ids(query.trace("dark/effect/elevation/2")).includes("effect/shadow/spread/level-1"));
  assert.equal(query.inspect("dark/color/focus/primary").node.context.origin, "recorded");
  const updated = engine.resolve(edit({ kind: "opacity", paths: ["focus/primary", "shadow/primary"], value: 0.35 }));
  const { changes } = query.compare(updated);
  for (const target of ["dark/effect/focus/base", "dark/effect/elevation/2"]) {
    assert.ok(changes.some(c => c.id === target && c.kinds.includes("value")));
    assert.ok(ids(query.dependents("dark/opacity/shadow/primary")).includes(target));
  }
  assert.ok(!changes.some(c => c.id.startsWith("light/")));
});

test("geometry follows the selected row or direct distance, even if a reachable size stays unchanged", () => {
  const button = "regular/medium/component/button/padding";
  const table = "regular/medium/component/table/padding";
  assert.deepEqual(query.inspect(table).node.sources, ["regular/space/800"]);
  assert.deepEqual(query.inspect(button).node.sources, ["regular/medium/row/object/padding/1600"]);
  assert.ok(ids(query.trace(button)).includes("regular/space/1600"));
  assert.ok(!ids(query.trace(table)).includes("scale/difference"));
  assert.ok(ids(query.trace("regular/medium/component/input/icon secondary")).includes("scale/iconScale"));
  assert.ok(!ids(query.trace("regular/medium/row/primitive/height")).includes("scale/iconScale"));
  const shifted = engine.queries(scaled({ spacing: 1 }));
  assert.equal(shifted.inspect(button).node.value, 21);
  assert.deepEqual(shifted.inspect("regular/space/1600").node.sources, query.inspect("regular/space/1600").node.sources);
  for (const size of base.geometry.sizes) assert.equal(shifted.inspect(`regular/${size}/component/table/padding`).node.value, 11);
  const small = "compact/extra small/component/input/label padding";
  assert.ok(ids(query.dependents("scale/spacing")).includes(small));
  const { changes, diagnostics } = query.compare(scaled({ spacing: -1 }));
  assert.ok(!changes.some(change => change.id === small));
  assert.ok(changes.some(change => change.id === button));
  assert.deepEqual(diagnostics, []);
});

test("size selection keeps the original ladder and spacing sources", () => {
  const reduced = engine.queries(scaled({ sizes: ["medium", "extra large"] }));
  assert.deepEqual(reduced.inspect("scale/sizes").node.value, ["medium", "extra large"]);
  for (const id of ["regular/medium/object", "compact/extra large/component/button/padding"]) {
    assert.deepEqual(ids(reduced.trace(id)), ids(query.trace(id)));
    assert.deepEqual(reduced.inspect(id).node, query.inspect(id).node);
  }
  assert.throws(() => reduced.inspect("regular/small/object"), /Unknown inspection/);
});

test("diagnostics separate evidence from AA and AAA actions and keep the path back to a problem", () => {
  const low = engine.resolve(bind("palette/indigo/200"));
  const policy = { aa: "block", aaa: "warn" };
  const q = engine.queries(base, { policy });
  const result = q.compare(low);
  const failing = result.diagnostics.filter(d => d.after?.target === check);
  assert.deepEqual(failing.map(d => d.after.action), ["block", "warn"]);
  assert.ok(failing.every(d => d.before === null && d.after.actual.ratio.toFixed(2) === "2.80"));
  assert.equal(result.changes.find(c => c.id === check).before.value.ratio.toFixed(2), "10.19");
  const next = engine.queries(low, { policy });
  assert.ok(ids(next.trace(failing[0].after.target)).includes("dark/palette/indigo/200"));
  const missing = next.diagnose().findings.filter(f => f.code === "requires-context");
  assert.ok(missing.length && missing.every(f => f.actual.ratio === null && f.action === "off"));
  const background = "background/base";
  const supplied = engine.queries(low, { backdrop: { dark: background, light: background } });
  assert.ok(!supplied.diagnose().findings.some(f => f.code === "requires-context"));
  assert.ok(ids(supplied.dependents("dark/color/background/base")).some(id => id.startsWith("contrast/Button Inner|")));
  const muted = engine.queries(low, { policy: { aa: "off", aaa: "off" } });
  assert.deepEqual(muted.diagnose().findings.filter(f => f.target === check).map(f => f.action), ["off", "off"]);
});

test("a new hue adds roles, a removed density drops its uses, and foreign builds fail before comparison", () => {
  const { configuration } = engine.editPalette(draft, { kind: "addHue", hue: "brick", from: "red" });
  configuration.density.available = ["regular"];
  const other = engine.resolve(configuration);
  const { changes } = query.compare(other);
  assert.ok(changes.some(c => c.id === "light/color/text/special/brick" && c.kinds[0] === "added"));
  assert.ok(changes.some(c => c.id === "compact/medium/component/button/padding" && c.kinds[0] === "removed"));
  assert.ok(query.dependents("dark/palette/slate/50").coverage.partial);
  assert.deepEqual(query.compare(JSON.parse(JSON.stringify(base))).changes, []);
  other.system.build = "0".repeat(64);
  assert.throws(() => query.compare(other), /same Stylos release build/);
  assert.throws(() => engine.queries(other), /same Stylos release build/);
});

test("authored coordinates stay inspectable without output adapters or a mutable draft", () => {
  const { configuration } = engine.editPalette(draft, { kind: "edit", modes: ["dark"],
    target: { kind: "paths", paths: ["indigo/700"] },
    operation: { kind: "color", value: { space: "oklch", lch: [55, 0.33, 276.1] } } });
  const resolved = resolvePrepared({ engine, get cssMetadata() { throw new Error("CSS requested"); } }, configuration);
  const q = engine.queries(resolved);
  resolved.colors.coordinates["dark:indigo/700"].lch[0] = 0;
  const finding = q.diagnose().findings.find(f => f.code === "out-of-gamut");
  assert.equal(finding.target, "dark/palette/indigo/700");
  assert.equal(q.trace(finding.target).nodes[1].value.lch[0], 55);
  assert.equal(finding.actual.coordinate.lch[0], 55);
});

test("structural diagnostics locate missing references, cycles and an icon exceeding its declared box", () => {
  const malformed = structuredClone(definition);
  const tokens = malformed.foundations.dimension;
  tokens.a = { type: "number", ref: "dimension/b" };
  tokens.b = { type: "number", ref: "dimension/a" };
  tokens.c = { type: "number", ref: "dimension/missing" };
  malformed.geometry.components.button.height = "space/100";
  const other = createEngine(malformed);
  const q = other.queries(other.resolve(draft));
  const { findings } = q.diagnose();
  assert.deepEqual(ids(q.trace("dimension/a")), ["dimension/a", "dimension/b"]);
  assert.deepEqual(findings.find(f => f.code === "cycle").actual, ["dimension/a", "dimension/b", "dimension/a"]);
  assert.equal(findings.find(f => f.code === "missing-reference").target, "dimension/c");
  assert.ok(findings.some(f => f.code === "geometry" && f.target === "regular/medium/component/button/icon"));
  assert.equal(query.diagnose().findings.filter(f => f.action === "block").length, 0);
});
