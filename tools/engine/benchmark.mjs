import { activePair, cellEdit } from "./scenarios.mjs";

// Copy the release vocabulary, retaining the mix of authored and generated roles.
// Give additional component cases distinct identities and their own role references.
export function workload(definition, draft, factor) {
  const d = structuredClone(definition);
  const configuration = structuredClone(draft);
  for (let i = 1; i < factor; i++) {
    const prefix = `sample-${i}/`;
    for (const role of definition.colors.roles) {
      const path = prefix + role.path;
      d.colors.roles.push({ ...role, path });
      if (role.generated) continue;
      d.rules.roles[path] = definition.rules.roles[role.path];
      configuration.colors.roles[path] = draft.colors.roles[role.path];
    }
    for (const [key, template] of Object.entries(definition.colors.specialScale.roles)) {
      d.colors.specialScale.roles[prefix + key] = template;
      configuration.colors.specialScale[prefix + key] = draft.colors.specialScale[key];
    }
    d.rules.baseTemplates.push(...definition.rules.baseTemplates.map(path => prefix + path));
    const ref = path => !path || path === "focus/primary" ? path : prefix + path;
    for (const pair of definition.contrast.pairs) {
      if (pair.component) d.contrast.pairs.push({ ...pair, component: prefix + pair.component,
        ink: ref(pair.ink), surface: ref(pair.surface) });
    }
  }
  return { definition: d, configuration };
}

export function summary(samples) {
  const sorted = [...samples].sort((a, b) => a - b);
  const middle = Math.floor(sorted.length / 2);
  const median = sorted.length % 2 ? sorted[middle] : (sorted[middle - 1] + sorted[middle]) / 2;
  const p95 = sorted[Math.ceil(sorted.length * 0.95) - 1];
  return { median: Number(median.toFixed(3)), p95: Number(p95.toFixed(3)) };
}

export function benchmark(runtime, draft, factor, apply) {
  const { api, css } = runtime;
  const { definition, configuration } = workload(runtime.definition, draft, factor);
  const engine = api.createEngine(definition);
  const original = engine.resolve(configuration);
  const baseline = engine.queries(original);
  const roles = Object.keys(original.semantics.roles).length;
  const cases = definition.contrast.pairs.filter(p => p.component).length;
  const warmup = factor === 1 ? 20 : 5;
  const count = factor === 1 ? 100 : 30;
  const samples = {};
  const now = () => performance.now();
  for (let i = -warmup; i < count; i++) {
    const mark = (name, start) => {
      const end = now();
      if (i >= 0) (samples[name] ??= []).push(end - start);
      return end;
    };
    // A drag reads from one baseline. It never compounds the preceding move.
    const command = cellEdit(50 + 20 * (i + warmup) / (count + warmup));
    const start = now();
    const edited = engine.editPalette(configuration, command);
    let at = mark("edit", start);
    const system = engine.resolve(edited.configuration);
    at = mark("resolve", at);
    api.previewOf(system);
    const pair = api.contrastPair(system, "dark", activePair);
    at = mark("live", start);
    const stylesheet = css(system);
    mark("css", at);
    mark("withCSS", start);
    if (apply) {
      apply(stylesheet);
      mark("withLayout", start);
    }
    at = now();
    const results = api.analyzeContrast(system, definition.contrast);
    mark("contrast", at);
    const inspection = now();
    const query = engine.queries(system);
    at = mark("index", inspection);
    const findings = query.diagnose();
    mark("findings", at);
    mark("diagnostics", inspection);
    at = now();
    const comparison = baseline.compare(system);
    mark("compare", at);
    if (!pair.ratio || !stylesheet.length || !results.length || !findings.coverage || !comparison.changes.length) {
      throw new Error("Incomplete editing pass");
    }
  }
  return { factor, roles, cases, warmup, count,
    timings: Object.fromEntries(Object.entries(samples).map(([name, values]) => [name, summary(values)])) };
}
