// This file and the comparator run unchanged in all three environments.
export const primary = "surface/bold/primary/default";
export const activePair = { foreground: "text/inverted", background: primary, use: "text" };
const policy = { aa: "block", aaa: "warn" };

export function cellEdit(lightness) {
  return { kind: "edit", modes: ["dark"], target: { kind: "paths", paths: ["indigo/700"] },
    operation: { kind: "color", value: { space: "oklch", lch: [lightness, 0.12, 275] } } };
}

function* drafts(engine, revisions) {
  for (const record of revisions) yield [`revision-${record.revision}`, record.configuration];
  const base = revisions[0].configuration;
  const bind = binding => ({ kind: "bind", paths: [primary], binding });
  const edit = (cfg, action) => engine.editSemantics(cfg, { ...action, modes: ["dark"] }).configuration;
  const pinned = edit(base, bind("palette/indigo/700"));
  yield ["pin", pinned, base];
  const moved = edit(pinned, { kind: "tone", tone: "primary", hue: "teal" });
  yield ["dark-tone", moved];
  const reset = { kind: "reset", paths: [primary] };
  yield ["release-pin", edit(moved, reset)];
  const low = edit(base, bind("palette/indigo/200"));
  yield ["low-contrast", low, base];
  yield ["restore-contrast", edit(low, reset)];
  yield ["spacing", { ...base, scale: { ...base.scale, spacing: 1 } }, base];
  yield ["geometry", { ...base, scale: { anchor: 48, sizeStep: "small", spacing: -3, iconScale: 110,
    sizes: ["extra large", "medium", "small"] },
    density: { available: ["regular", "spacious"] } }, base];
  yield ["corners", { ...base, corners: { scale: 1, round: true },
    families: { Input: { corners: "scale", shadow: "off" }, Button: { shadow: "off" } } }, base];
  yield ["manual-corners", { ...base, corners: { scale: [0, 0, 3.5, 6, 10] }, families: { Input: { corners: "round" } } }, base];
  yield ["family-round", { ...base, scale: { ...base.scale, anchor: 48 }, corners: { round: true } }, base];
  const all = engine.editPalette(base, {
    kind: "edit", modes: ["light", "dark"], target: { kind: "all" },
    operation: { kind: "shift", channel: "hue", space: "oklch", value: 7 },
  });
  yield ["palette", all.configuration, base];
  const cell = engine.editPalette(base, cellEdit(55)).configuration;
  yield ["cell", cell, base];
  const curve = engine.editPalette(cell, {
    kind: "edit", modes: ["light", "dark"], target: { kind: "rows", hues: ["indigo", "teal"] },
    operation: { kind: "curve", channel: "chroma", space: "oklch", operation: "shift", points: [[500, 0], [800, 0.2]] },
  }).configuration;
  yield ["curve", curve];
  const added = engine.editPalette(curve, { kind: "addHue", hue: "brand", from: "teal" }).configuration;
  yield ["new-hue", added];
  yield ["reopened", JSON.parse(JSON.stringify(added))];
}

export function scenarios(runtime, revisions, visit) {
  const { api, css } = runtime;
  let { engine } = runtime;
  let previous;
  for (const [name, draft, from] of drafts(engine, revisions)) {
    if (from) previous = engine.queries(engine.resolve(from), { policy });
    if (name === "reopened") engine = api.createEngine(runtime.definition);
    const system = engine.resolve(draft);
    const query = engine.queries(system, { policy });
    const output = {
      buttonIcon: engine.component("Button Icon", { states: ["active", "hover"], focused: true,
        axes: { variant: "outline", tone: "danger" } }, system),
      field: engine.component("Input Text", { states: ["hover", "focus"], axes: { validation: "error" } }, system),
      select: engine.component("Select", { states: ["hover", "disabled"], filled: true, clearable: true }),
      system, css: css(system), preview: api.previewOf(system),
      pair: api.contrastPair(system, "dark", activePair),
      report: engine.analyze(draft, policy),
      sources: query.trace("regular/medium/component/button/padding"),
      consumers: query.dependents("dark/tone/primary"),
      diagnostics: query.diagnose(),
      comparison: previous ? previous.compare(system) : null,
    };
    visit(name, output);
    previous = query;
  }
}

// Independent examples catch regressions shared by the three builds.
export function checkExamples(name, { system, pair, comparison }) {
  const { roles } = system.semantics;
  const { rows, components } = system.geometry.byDensity.regular;
  const dark = roles[primary].dark;
  const expect = (path, actual, expected) => compare(expected, actual, name + "/" + path);
  if (name === "revision-1" || name === "spacing") {
    expect("height", rows["object/height"][2], 40);
    expect("padding", components["button/padding"].values[2], name === "spacing" ? 21 : 20);
    expect("table", components["table/padding"].values, Array(5).fill(name === "spacing" ? 11 : 10));
  }
  if (name === "geometry") {
    expect("sizes", system.geometry.sizes, ["small", "medium", "extra large"]);
    expect("padding", components["button/padding"].values, [17, 20, 27]);
    expect("medium", rows["object/height"][1], 48);
  }
  if (name === "corners" || name === "manual-corners") {
    const manual = name === "manual-corners";
    const focus = system.corners.components.button.focus.value;
    expect("button outline", manual ? focus : rows[focus][2], manual ? 5.5 : 22);
    expect("item outline", system.corners.components["dropdown item"].focus.value, 0);
    expect("radii", ["button", "input", "select", "dropdown", "dropdown item", "button inner"]
      .map(id => components[id + "/radius"].values[2]), manual ? [3.5, 20, 20, 3.5, 0, 1000] : [20, 1, 1, 1, 1, 1000]);
  }
  if (name === "family-round") {
    expect("object/round", rows["object/round"][2], 24);
    for (const id of ["input", "select", "input search", "text area", "button", "button icon"]) {
      expect(id, components[id + "/radius"].values[2], 24);
    }
  }
  if (name === "revision-2" || name === "revision-3") {
    expect("height", rows["object/height"][2], 34);
    expect("density", system.setting.densities, ["regular"]);
    expect("primary", dark.ref, "palette/teal/700");
  }
  if (name === "revision-3") expect("danger", roles["surface/bold/danger/default"].dark.ref, "palette/brick/700");
  if (name === "new-hue") expect("brand", roles["text/special/brand"].light.ref, "palette/brand/700");
  if (name === "pin") {
    expect("pin changes", comparison.changes.map(c => [c.id, c.kinds]), [["dark/color/" + primary, ["binding"]]]);
  }
  if (name === "dark-tone" || name === "release-pin") {
    expect("light", roles[primary].light.ref, "palette/indigo/700");
    expect("dark", dark.ref, name === "dark-tone" ? "palette/indigo/700" : "palette/teal/700");
  }
  if (name === "low-contrast" || name === "restore-contrast") {
    const low = name === "low-contrast";
    expect("ratio", pair.ratio.toFixed(2), low ? "2.80" : "10.19");
    expect("AA + AAA", pair.checks.map(c => c.status), low ? ["fail", "fail"] : ["pass", "pass"]);
  }
  if (name === "reopened") {
    expect("changes", comparison.changes, []);
    expect("diagnostics", comparison.diagnostics, []);
  }
}

export function compare(expected, actual, path) {
  if (expected === actual) return;
  if (typeof expected === "number" && typeof actual === "number" &&
      /\/(?:ratio|(?:rgb|lch)\/[012])$/.test(path)) {
    // Hue is expressed in degrees. Compare its drift as a fraction of a turn.
    const unit = path.endsWith("/lch/2") ? 360 : 1;
    if (Math.abs(actual - expected) / unit <= 1e-12) return;
  }
  if (expected && actual && typeof expected === "object" && typeof actual === "object"
      && Array.isArray(expected) === Array.isArray(actual)) {
    for (const key of Object.keys(expected)) {
      if (!Object.hasOwn(actual, key)) throw new Error(`${path}/${key} is missing`);
      compare(expected[key], actual[key], path + "/" + key);
    }
    for (const key of Object.keys(actual)) if (!Object.hasOwn(expected, key)) throw new Error(`Unexpected ${path}/${key}`);
    return;
  }
  if (path.endsWith("/css") && typeof expected === "string" && typeof actual === "string") {
    const lines = actual.split("\n");
    const original = expected.split("\n");
    const i = original.findIndex((line, n) => line !== lines[n]);
    const line = i < 0 ? original.length : i;
    throw new Error(`${path} line ${line + 1}: expected ${original[line]}, got ${lines[line]}`);
  }
  const show = value => String(JSON.stringify(value)).slice(0, 130);
  throw new Error(`${path}: expected ${show(expected)}, got ${show(actual)}`);
}
