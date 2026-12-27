import test from "node:test";
import assert from "node:assert/strict";
import { fileURLToPath } from "node:url";
import { loadSystemInputs } from "../lib/engine-inputs.mjs";
import { defaultProject } from "../lib/project.mjs";
import { createEngine } from "@stylos/engine";
import { compare, checkExamples } from "./scenarios.mjs";
import { summary, workload } from "./benchmark.mjs";

const root = fileURLToPath(new URL("../../", import.meta.url));
const { engine, definition } = loadSystemInputs(root);
const draft = defaultProject(root).draft.configuration;

test("parity tolerates small arithmetic drift only on colour channels and raw ratios", () => {
  const close = 1 + 1e-13;
  compare({ ratio: 1, rgb: [1], lch: [1] }, { lch: [close], ratio: close, rgb: [close] }, "web/pair");
  compare(254.8576843310654, 254.857684331062, "web/slate/975/lch/2");
  assert.throws(() => compare(250, 250.000000001, "web/lch/2"), /web\/lch/);
  assert.throws(() => compare(0.3, 0.30000000001, "web/lch/1"), /web\/lch/);
  assert.throws(() => compare(1, close, "web/height"), /web\/height/);
  assert.throws(() => compare(1, 1.01, "web/ratio"), /web\/ratio/);
  assert.throws(() => compare({ ratio: 1, status: "pass" }, { ratio: close, status: "fail" }, "web"), /web\/status/);
  assert.throws(() => compare({ binding: "inherit" }, {}, "offline/pin"), /offline\/pin\/binding is missing/);
  assert.throws(() => compare({}, { extra: 1 }, "offline"), /Unexpected offline\/extra/);
  assert.throws(() => compare("a\nb", "a\nB", "web/edit/css"), /web\/edit\/css line 2/);
});

test("independent checks fail when every runtime would agree on a wrong reference height", () => {
  const system = engine.resolve(draft);
  system.geometry.byDensity.regular.rows["object/height"][2] = 38;
  assert.throws(() => checkExamples("revision-1", { system }), /height: expected 40, got 38/);
});

test("the median averages the middle pair and P95 uses nearest rank", () => {
  const samples = Array.from({ length: 100 }, (_, i) => 100 - i);
  assert.deepEqual(summary(samples), { median: 50.5, p95: 95 });
  assert.deepEqual(summary([5, 1, 2]), { median: 2, p95: 5 });
  assert.equal(samples[0], 100);
});

test("stress fixtures scale real roles and component cases without mutating release inputs", () => {
  const original = engine.resolve(draft);
  const cases = d => d.contrast.pairs.filter(p => p.component).length;
  const roles = s => Object.keys(s.semantics.roles).length;
  const before = structuredClone({ definition, draft });
  for (const factor of [1, 5, 10]) {
    const data = workload(definition, draft, factor);
    const scaled = createEngine(data.definition);
    const result = scaled.resolve(data.configuration);
    assert.equal(roles(result), factor * roles(original));
    assert.equal(cases(data.definition), factor * cases(definition));
    assert.deepEqual(result.geometry, original.geometry);
    const findings = scaled.queries(result).diagnose().findings;
    assert.ok(!findings.some(f => f.code === "missing-reference" || f.code === "cycle"));
  }
  assert.deepEqual({ definition, draft }, before);
});
