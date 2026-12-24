import test from "node:test";
import assert from "node:assert/strict";

import path from "node:path";
import { fileURLToPath } from "node:url";

import { buildPages, pageContext, readLogo, renderComponentPage } from "./build-component-page.mjs";
import { loadTheme } from "./lib/theme.mjs";
import { checkRegistry } from "./lint-registry.mjs";
import { composeFigmaDescription, registryPathFor, loadRegistry } from "./lib/registry.mjs";
import { defaultAssignment, sampleHtml } from "./lib/preview.mjs";

// The contracts under test are fixtures; the theme is the repository's own,
// because it is resolved from tokens/ and a fixture has none.
const repoRoot = path.dirname(path.dirname(fileURLToPath(import.meta.url)));

// A stand-in for tokens/. The real resolver reads the canonical set; a test
// says which names exist and nothing else, so a token renamed in tokens/ does
// not break a test that is about the contract.
const TOKENS = new Map([
  ["box:size/s-2_000", 16],
  ["box:size/s-3_000", 24],
  ["gap:gap/g-0_500", 4],
  ["font_size:size/0_750", 12],
  ["line_height:line height/string/0_750", 12],
]);
const resolveToken = (field, name) => TOKENS.get(`${field}:${name}`);

// An entry in the shape lib/registry.mjs produces. Two builders, because the
// registry holds two kinds of thing: inventory rows with no contract at all,
// and the contracts. A test says only what it is about; everything else is
// valid by construction.

function legacy(id, fields = {}) {
  return {
    file: registryPathFor(id),
    id,
    name: id,
    family: null,
    level: "element",
    role: "input",
    html: null,
    status: null,
    version: null,
    summary: null,
    purpose: null,
    useWhen: [],
    doNotUseWhen: [],
    flowBehavior: ["hug"],
    children: [],
    parents: [],
    uses: [],
    usedBy: [],
    a11y: [],
    sizingModel: null,
    variants: null,
    motion: null,
    api: [],
    limitations: [],
    figmaNotes: [],
    notes: "",
    figma: null,
    import: null,
    extra: {},
    ...fields,
  };
}

function contract(fields = {}) {
  return legacy("Checkbox Input", {
    family: "Checkbox",
    html: '<input type="checkbox">',
    status: "draft",
    version: "0.1.0",
    summary: "The checkbox control alone.",
    purpose: "Selection has to be shown where the surroundings already explain themselves.",
    useWhen: ["The surrounding content identifies what is being selected."],
    doNotUseWhen: [{ text: "The option is standalone.", instead: "Checkbox Label" }],
    a11y: [{ status: "requires", note: "The parent supplies the accessible name." }],
    sizingModel: {
      horizontal: "fixed",
      vertical: "fixed",
      adjustable: { horizontal: false, vertical: false },
      intent: "Square at every size, and the run is authored.",
      sizes: [
        {
          size: "extra small",
          box: "size/s-2_000",
          gap: "gap/g-0_500",
          font_size: "size/0_750",
          line_height: "line height/string/0_750",
        },
        { size: "medium", box: "size/s-3_000" },
      ],
    },
    variants: { count: 4, complete_cross_product: true },
    api: [
      {
        name: "size",
        kind: "variant",
        default: "extra small",
        description: "The box dimension.",
        values: [
          {
            value: "extra small",
            rationale: "Dense contexts where the row supplies the hit area.",
            a11y: { status: "warning", criterion: "WCAG 2.2 SC 2.5.8", note: "16 against 24." },
          },
          { value: "medium" },
        ],
      },
      {
        name: "is checked",
        kind: "variant",
        default: "false",
        description: "Selection.",
        values: [{ value: "false" }, { value: "true" }],
      },
    ],
    limitations: ["No validation property."],
    figma: {
      file_key: "WUc07ZBtjRvypXtsOlbVut",
      node_id: "4349-1753",
      last_verified: "2026-08-26",
    },
    ...fields,
  });
}

// `instead` is an anchor: the alternative has to exist for the contract to
// pass at all, so every registry a test runs against carries it.
const alternative = legacy("Checkbox Label", { family: "Checkbox" });

function check(entry, options) {
  return checkRegistry([entry, alternative], { resolveToken, ...options });
}

/** Apply a change to one property of the contract, leaving the rest valid. */
function withApi(change) {
  const entry = contract();
  entry.api = change(entry.api);
  return entry;
}

test("passes a contract that carries every field correctly", () => {
  const result = check(contract());
  assert.deepEqual(result.errors, []);
  assert.equal(result.ok, true);
});

test("fails a status outside the three", () => {
  assert.match(
    check(contract({ status: "wip" })).errors.join("\n"),
    /status "wip" is not one of draft, ready, deprecated/
  );
});

test("fails a version that is not a full release string", () => {
  assert.match(
    check(contract({ version: "0.1" })).errors.join("\n"),
    /version "0.1" is not a release/
  );
});

test("fails a version ahead of the release package.json names", () => {
  assert.match(
    check(contract({ version: "0.2.0" }), { systemVersion: "0.1.0" }).errors.join("\n"),
    /version "0.2.0" is ahead of package.json \(0.1.0\)/
  );
});

test("accepts a version at or behind the release package.json names", () => {
  for (const version of ["0.1.0", "0.0.9"]) {
    assert.deepEqual(check(contract({ version }), { systemVersion: "0.1.0" }).errors, []);
  }
});

test("says nothing about version when there is no package.json version to check against", () => {
  assert.deepEqual(check(contract({ version: "9.9.9" })).errors, []);
});

test("fails a property kind outside the supported vocabulary", () => {
  const entry = withApi((api) => [{ ...api[0], kind: "enum" }, api[1]]);
  assert.match(check(entry).errors.join("\n"), /kind "enum", not one of variant, text, string, number, boolean, instance, slot/);
});

test("fails an a11y status outside the four, wherever the finding hangs", () => {
  assert.match(
    check(contract({ a11y: [{ status: "note", note: "…" }] })).errors.join("\n"),
    /a11y has a11y\.status "note"/
  );

  const onProperty = withApi((api) => [{ ...api[0], a11y: { status: "note" } }, api[1]]);
  assert.match(check(onProperty).errors.join("\n"), /api "size" has a11y\.status "note"/);

  const onValue = withApi((api) => [
    {
      ...api[0],
      values: [{ ...api[0].values[0], a11y: { status: "note" } }, api[0].values[1]],
    },
    api[1],
  ]);
  assert.match(check(onValue).errors.join("\n"), /value "extra small" has a11y\.status "note"/);
});

test("fails a default that is not one of the property's values", () => {
  const entry = withApi((api) => [{ ...api[0], default: "tiny" }, api[1]]);
  assert.match(
    check(entry).errors.join("\n"),
    /defaults to "tiny", which is not one of its values \(extra small, medium\)/
  );
});

test("fails an instead naming a component that is not in the registry", () => {
  const entry = contract({ doNotUseWhen: [{ text: "…", instead: "Toggle Label" }] });
  assert.match(
    check(entry).errors.join("\n"),
    /do_not_use_when names "Toggle Label" as the alternative, which has no matching component id/
  );
});

test("says nothing about an instead that is deliberately null", () => {
  const entry = contract({ doNotUseWhen: [{ text: "Nothing else is right.", instead: null }] });
  assert.deepEqual(check(entry).errors, []);
});

test("says nothing about a list of insteads that all resolve", () => {
  const entry = contract({
    doNotUseWhen: [{ text: "The control acts.", instead: ["Checkbox Label", "Checkbox Input"] }],
  });
  assert.deepEqual(check(entry).errors, []);
});

// A family named as the alternative is a list, and one broken member of it is
// as much a dangling anchor as a broken lone id.
test("fails one member of an instead list that names nothing", () => {
  const entry = contract({
    doNotUseWhen: [{ text: "The control acts.", instead: ["Checkbox Label", "Toggle Label"] }],
  });
  assert.match(
    check(entry).errors.join("\n"),
    /do_not_use_when names "Toggle Label" as the alternative, which has no matching component id/
  );
});

test("fails a variant count that does not match the product of the value counts", () => {
  const entry = contract({ variants: { count: 60, complete_cross_product: true } });
  assert.match(
    check(entry).errors.join("\n"),
    /variants\.count is 60, but the variant properties .* multiply to 4/
  );
});

test("says nothing about a count where the cross product is declared incomplete", () => {
  const entry = contract({ variants: { count: 3, complete_cross_product: false } });
  assert.deepEqual(check(entry).errors, []);
});

test("fails a value that carries a finding and no rationale", () => {
  const entry = withApi((api) => [
    {
      ...api[0],
      values: [{ value: "extra small", a11y: { status: "warning", note: "…" } }, api[0].values[1]],
    },
    api[1],
  ]);
  assert.match(
    check(entry).errors.join("\n"),
    /value "extra small" carries an a11y finding and no rationale/
  );
});

test("fails controls naming a property this component does not have", () => {
  const entry = withApi((api) => [
    ...api,
    { name: "has icon", kind: "boolean", description: "…", controls: ["icon"] },
  ]);
  assert.match(
    check(entry).errors.join("\n"),
    /controls "icon", which is not a property of this component/
  );
});

test("fails controls on a property that is not a boolean", () => {
  const entry = withApi((api) => [
    { ...api[0], controls: ["is checked"] },
    api[1],
  ]);
  assert.match(check(entry).errors.join("\n"), /has controls but kind "variant"/);
});

test("fails a controlled property that does not immediately follow its boolean", () => {
  const entry = withApi((api) => [
    { name: "has icon", kind: "boolean", description: "…", controls: ["icon"] },
    ...api,
    { name: "icon", kind: "instance", description: "…" },
  ]);
  assert.match(
    check(entry).errors.join("\n"),
    /controls "icon", which does not immediately follow it in api order/
  );
});

test("says nothing about a controlled group that is adjacent", () => {
  const entry = withApi((api) => [
    ...api,
    { name: "has icon", kind: "boolean", description: "…", controls: ["icon", "icon size"] },
    { name: "icon", kind: "instance", description: "…" },
    { name: "icon size", kind: "variant", description: "…" },
  ]);
  assert.deepEqual(check(entry).errors, []);
});

test("fails a sizing run that does not match the size property, value for value", () => {
  const entry = contract();
  entry.sizingModel = {
    ...entry.sizingModel,
    sizes: [{ size: "medium", box: "size/s-3_000" }, { size: "extra small", box: "size/s-2_000" }],
  };
  assert.match(
    check(entry).errors.join("\n"),
    /sizing_model\.sizes is medium, extra small but the size property is extra small, medium/
  );
});

test("fails a sizing axis outside the three", () => {
  const entry = contract();
  entry.sizingModel = { ...entry.sizingModel, horizontal: "stretch" };
  assert.match(
    check(entry).errors.join("\n"),
    /sizing_model\.horizontal is "stretch", not one of hug, fixed, fill/
  );
});

test("requires both dimension types", () => {
  const entry = contract();
  for (const axis of ["horizontal", "vertical"]) {
    const sizing = { ...entry.sizingModel };
    delete sizing[axis];
    const result = check({ ...entry, sizingModel: sizing });
    assert.ok(result.errors.some((error) => error.includes(`sizing_model.${axis} is "undefined"`)), axis);
  }
  const result = check({ ...entry, sizingModel: { ...entry.sizingModel, horizontal: "absolute" } });
  assert.ok(result.errors.some((error) => error.includes('sizing_model.horizontal is "absolute"')));
});

test("rejects incomplete, misspelled and legacy component-wide adjustment permissions", () => {
  const entry = contract();
  for (const adjustable of [undefined, false, true, [], {},
    { horizontal: true }, { vertical: false },
    { horizontal: "false", vertical: false },
    { horizontal: true, vertical: false, width: true }]) {
    const result = check({ ...entry, sizingModel: { ...entry.sizingModel, adjustable } });
    assert.ok(result.errors.some((error) => error.includes("sizing_model.adjustable")), JSON.stringify(adjustable));
  }
});

test("allows a width override independently of default sizing", () => {
  const entry = contract();
  for (const horizontal of ["hug", "fixed", "fill"]) {
    const sizingModel = { ...entry.sizingModel, horizontal,
      adjustable: { horizontal: true, vertical: false } };
    assert.deepEqual(check({ ...entry, sizingModel }).errors, []);
    const html = renderComponentPage({ ...entry, sizingModel }, pageContext([entry, alternative], { resolveToken }));
    assert.match(html, /Width adjustment<\/span><span class="v">Allowed<\/span>/);
    assert.match(html, /Height adjustment<\/span><span class="v">Not allowed<\/span>/);
    assert.doesNotMatch(html, /\[object Object\]/);
  }
});

test("fails a dimension or type measure written as a number", () => {
  const entry = contract();
  entry.sizingModel = {
    ...entry.sizingModel,
    sizes: [
      { size: "extra small", box: 16, gap: "gap/g-0_500" },
      { size: "medium", box: "size/s-3_000" },
    ],
  };
  assert.match(
    check(entry).errors.join("\n"),
    /has box: 16 — every dimension and type measure is a token name, never a number/
  );
});

test("fails a token name that addresses nothing in tokens/", () => {
  const entry = contract();
  entry.sizingModel = {
    ...entry.sizingModel,
    sizes: [
      { size: "extra small", box: "size/s-2_000", font_size: "size/9_999" },
      { size: "medium", box: "size/s-3_000" },
    ],
  };
  assert.match(
    check(entry).errors.join("\n"),
    /has font_size: "size\/9_999", which does not resolve against tokens\/font\.yaml/
  );
});

test("says nothing about token names where no resolver was handed in", () => {
  const entry = contract();
  entry.sizingModel = {
    ...entry.sizingModel,
    sizes: [
      { size: "extra small", box: "size/s-2_000", font_size: "size/9_999" },
      { size: "medium", box: "size/s-3_000" },
    ],
  };
  assert.deepEqual(checkRegistry([entry, alternative]).errors, []);
});

test("fails a line height family outside the four", () => {
  const entry = contract();
  entry.sizingModel = {
    ...entry.sizingModel,
    sizes: [
      { size: "extra small", box: "size/s-2_000", line_height_family: "label" },
      { size: "medium", box: "size/s-3_000" },
    ],
  };
  assert.match(
    check(entry).errors.join("\n"),
    /line_height_family "label", not one of text, string, heading, code/
  );
});

test("fails a motion key outside the three the block owns", () => {
  const entry = contract({ motion: { loop: true, intent: "It turns.", duration: "1.2s" } });
  assert.match(check(entry).errors.join("\n"), /motion\.duration is not one of drives, loop, intent/);
});

test("fails a motion loop that is not true or false", () => {
  const entry = contract({ motion: { loop: "yes", intent: "It turns." } });
  assert.match(check(entry).errors.join("\n"), /motion\.loop is "yes", not true or false/);
});

test("fails a motion drives naming a property the component does not have", () => {
  const entry = contract({ motion: { drives: "angle", loop: true, intent: "It turns." } });
  assert.match(
    check(entry).errors.join("\n"),
    /motion\.drives is "angle", which is not a property of this component/
  );
  const named = contract({ motion: { drives: "size", loop: true, intent: "It turns." } });
  assert.deepEqual(check(named).errors, []);
});

test("fails a figma_notes entry that is not a string", () => {
  const entry = contract({ figmaNotes: ["A note.", { text: "A mapping." }] });
  assert.match(check(entry).errors.join("\n"), /figma_notes\[1\] is .* the block is a sequence of strings/);
});

// §3.2 — judgements, and none of them stops a build.

test("reports a contract missing its narrative, without failing", () => {
  const result = check(contract({ summary: null, useWhen: [] }));
  assert.equal(result.ok, true);
  assert.match(result.reports.join("\n"), /has an api but no summary, use_when/);
});

test("reports a property with no description", () => {
  const entry = withApi((api) => [{ ...api[0], description: undefined }, api[1]]);
  assert.match(check(entry).reports.join("\n"), /property "size" has no description/);
});

test("reports a sizing model with no intent, and an api with no sizing model at all", () => {
  const entry = contract();
  entry.sizingModel = { ...entry.sizingModel, intent: undefined };
  assert.match(check(entry).reports.join("\n"), /has a sizing_model with no intent/);
  assert.match(check(contract({ sizingModel: null })).reports.join("\n"), /has an api but no sizing_model/);
});

test("reports a warning that names no criterion", () => {
  const entry = contract({ a11y: [{ status: "warning", note: "The copy is the accessible name." }] });
  assert.match(
    check(entry).reports.join("\n"),
    /records an a11y warning on the component without naming a criterion/
  );
});

test("reports a ready contract whose Figma record has gone stale", () => {
  const fresh = contract({ status: "ready" });
  const today = new Date("2026-09-30T00:00:00Z");
  assert.deepEqual(
    check(fresh, { today }).reports.filter((line) => line.includes("last verified")),
    []
  );
  assert.match(
    check(fresh, { today: new Date("2027-01-01T00:00:00Z") }).reports.join("\n"),
    /is ready and was last verified against Figma \d+ days ago \(2026-08-26\)/
  );
});

test("reports a ready entry that records no html", () => {
  // "no semantic html" is a value; absence means nobody has looked yet.
  const silent = contract({ status: "ready", html: null });
  assert.equal(check(silent).ok, true);
  assert.match(check(silent).reports.join("\n"), /is ready and records no html/);
  assert.deepEqual(
    check(contract({ status: "ready", html: "no semantic html" })).reports.filter((line) =>
      line.includes("no html")
    ),
    []
  );
});

test("reports a motion block with no intent", () => {
  const entry = contract({ motion: { loop: true } });
  assert.match(check(entry).reports.join("\n"), /has a motion block with no intent/);
});

test("reports a family with only one member in it", () => {
  const result = checkRegistry([contract(), legacy("Toggle")]);
  assert.match(result.reports.join("\n"), /is the only member of family "Checkbox"/);
});

// §3.3 — most entries carry none of this, and absence is never a failure.

test("a legacy entry with no contract fields fails nothing and still gets a page", () => {
  const entries = [legacy("Table / TD Text", { level: "object", role: "output" })];
  const result = checkRegistry(entries);
  assert.deepEqual(result.errors, []);

  const pages = buildPages(entries, { generated: "2026-08-27", resolveToken });
  const html = pages.get("table/td-text.html");
  assert.ok(html, "no page was written for the legacy entry");
  assert.match(html, /Table \/ TD Text/);
  assert.match(html, /No contract is written for this component/);
});

test("invents no copy for a field that is absent", () => {
  const html = buildPages([legacy("Popover")], { generated: "2026-08-27", resolveToken }).get(
    "popover.html"
  );
  assert.doesNotMatch(html, /not specified|none recorded|TBD|Purpose|Public API|Sizing model/);
});

test("groups and orders the sections as §4.1 fixes them", () => {
  const entry = contract();
  const html = renderComponentPage(entry, pageContext([entry, alternative], { resolveToken }));
  const headings = [...html.matchAll(/<h2>([^<]+)<\/h2>/g)].map((match) => match[1]);
  assert.deepEqual(headings, [
    "Purpose",
    "Use when / do not use when",
    "Requirements",
    "Public API",
    "Sizing and type",
    "Limitations",
    "Record",
  ]);
});

test("renders html, motion and figma_notes, each where it is read", () => {
  const entry = contract({
    motion: { drives: "size", loop: true, intent: "Stopped, it is a shape with no meaning." },
    figmaNotes: ["has scrollbar draws the bar; it is not part of the API."],
  });
  const html = renderComponentPage(entry, pageContext([entry, alternative], { resolveToken }));

  const headings = [...html.matchAll(/<h2>([^<]+)<\/h2>/g)].map((match) => match[1]);
  assert.deepEqual(headings, [
    "Purpose",
    "Use when / do not use when",
    "Requirements",
    "Public API",
    "Sizing and type",
    "Motion",
    "Limitations",
    "Notes on the Figma implementation",
    "Record",
  ]);

  // The semantic sketch is markup as text, and it is escaped like every other
  // string out of the YAML.
  assert.match(html, /<dt>HTML<\/dt><dd><span class="mono">&lt;input type=&quot;checkbox&quot;&gt;/);
  assert.match(html, /Stopped, it is a shape with no meaning\./);
  assert.match(html, /has scrollbar draws the bar/);
});

test("unified component records link every authored Figma treatment", () => {
  const entries = loadRegistry(repoRoot);
  const context = pageContext(entries, { root: repoRoot });
  for (const id of ["Button", "Tag", "Tag Interactive"]) {
    const entry = entries.find(item => item.id === id);
    const html = renderComponentPage(entry, context);
    for (const source of entry.figma.sources) {
      assert.ok(html.includes(`https://www.figma.com/design/${source.file_key}/?node-id=${source.node_id}`), source.name);
      assert.ok(html.includes(source.name), source.name);
      assert.ok(html.includes(source.last_verified), source.name);
    }
    assert.ok(!html.includes("node-id=undefined"));
  }
});

test("resolves every token name and prints the value with the name", () => {
  const entry = contract();
  const html = renderComponentPage(entry, pageContext([entry, alternative], { resolveToken }));

  // The value leads, the address follows. Neither reads on its own.
  assert.match(html, /<span class="value-px">16<span class="faint"> px<\/span><\/span>/);
  assert.match(html, /<span class="token">size\/s-2_000<\/span>/);
  assert.match(html, /<span class="value-px">4<span class="faint"> px<\/span><\/span>/);
  assert.match(html, /<span class="token">gap\/g-0_500<\/span>/);

  // Font size and line height are on the same rows, not in a section of their
  // own: they move with the box and are compared against it.
  assert.match(html, /<span class="token">line height\/string\/0_750<\/span>/);
  assert.doesNotMatch(html, /<h2>Typography<\/h2>/);

  // The field says which collection answers for it.
  assert.match(html, /<span class="from">dimension<\/span>/);
  assert.match(html, /<span class="from">font<\/span>/);
});

test("leaves no bare token name anywhere on the page", () => {
  const entry = contract();
  const html = renderComponentPage(entry, pageContext([entry, alternative], { resolveToken }));
  for (const match of html.matchAll(/<span class="token">([^<]+)<\/span>/g)) {
    assert.notEqual(resolveToken("box", match[1]) ?? resolveToken("gap", match[1]) ??
      resolveToken("font_size", match[1]) ?? resolveToken("line_height", match[1]), undefined,
      `${match[1]} is printed without a value`);
  }
});

test("gives every value a preview slot at the size a real render would take", () => {
  const entry = contract();
  const html = renderComponentPage(entry, pageContext([entry, alternative], { resolveToken }));
  // extra small resolves to a 16px box and medium to a 24px one, through
  // tokens/ — the slot is measured, not guessed.
  assert.match(html, /class="slot" style="width:16px;height:16px"/);
  assert.match(html, /class="slot" style="width:24px;height:24px"/);
  assert.match(html, /title="size=extra small, is checked=false"/);
});

test("takes the slot height from the taller of the box and the line box", () => {
  // Which is why no height is recorded: at extra small this component's line
  // box is 18 and its box is 16, so the render is 18 tall.
  const entry = contract({
    sizingModel: {
      horizontal: "hug",
      vertical: "hug",
      adjustable: { horizontal: false, vertical: false },
      intent: "Height follows the line box where the copy wraps.",
      sizes: [{ size: "extra small", box: "size/s-2_000", line_height: "line height/text/0_750" }],
    },
  });
  const context = pageContext([entry, alternative], {
    resolveToken: (field, name) =>
      name === "line height/text/0_750" ? 18 : resolveToken(field, name),
  });
  assert.match(renderComponentPage(entry, context), /class="slot" style="width:168px;height:18px"/);
});

test("escapes every string out of the YAML — no field is trusted markup", () => {
  const entry = contract({ summary: '</style><script>alert(1)</script>' });
  const html = renderComponentPage(entry, pageContext([entry, alternative], { resolveToken }));
  assert.doesNotMatch(html, /<script>alert/);
  assert.match(html, /&lt;script&gt;alert\(1\)/);
});

test("composes the Figma description from the summary and both lists", () => {
  const [summary, use, avoid, ...rest] = composeFigmaDescription(contract()).split("\n\n");
  assert.equal(rest.length, 0);
  assert.equal(summary, "The checkbox control alone.");
  assert.match(use, /^\*\*Use when\*\*\n- The surrounding content identifies/);
  assert.equal(avoid, "**Do not use when**\n- The option is standalone. Use Checkbox Label instead.");
});

test("reaches nothing over the network — no CDN, no remote font, no fetch", () => {
  const entry = contract();
  const pages = buildPages([entry, alternative], {
    generated: "2026-08-27",
    resolveToken,
    theme: loadTheme(repoRoot),
    logo: readLogo(repoRoot),
  });
  for (const [name, html] of pages) {
    const remote = [...html.matchAll(/(https?:)?\/\/[^"'\s)]+/g)].map((match) => match[0]);
    // The Figma links, built from the entries themselves, and the SVG
    // namespace on the inlined wordmark — an identifier, not an address.
    const allowed = (url) =>
      url.startsWith("https://www.figma.com/design/") || url === "http://www.w3.org/2000/svg";
    assert.ok(remote.every(allowed), `${name} reaches ${remote.filter((url) => !allowed(url))}`);
    assert.doesNotMatch(html, /<script/);
    assert.doesNotMatch(html, /<link[^>]+stylesheet/);
    // The self-hosted subsets are relative, and stay relative from any depth.
    assert.match(html, /url\("\.\.\/assets\/fonts\/georama-latin\.woff2"\)/);
  }
});

test("links between pages relatively, from wherever the page sits in the tree", () => {
  const nested = legacy("Table / TD Text", {
    level: "object",
    children: ["Checkbox Label"],
  });
  const pages = buildPages([nested, alternative], { generated: "2026-08-27", resolveToken });
  assert.match(pages.get("table/td-text.html"), /href="\.\.\/checkbox-label\.html"/);
  assert.match(pages.get("table/td-text.html"), /href="\.\.\/index\.html"/);
  assert.match(pages.get("checkbox-label.html"), /href="index\.html"/);
});

test("links a family member to its siblings and nothing else", () => {
  const entry = contract();
  const html = renderComponentPage(entry, pageContext([entry, alternative], { resolveToken }));
  assert.match(html, /Checkbox family: <a href="checkbox-label\.html">Checkbox Label<\/a>/);
  assert.doesNotMatch(html, /checkbox-input\.html">Checkbox Input/);
});

test("carries no token value onto the page", () => {
  const entry = contract();
  const html = renderComponentPage(entry, pageContext([entry, alternative], { resolveToken }));
  // A contract with no sizing model puts no token name in front of the reader.
  // The stylesheet is exempt: it is dressed from tokens/ by tools/lib/theme.mjs
  // and says so, which is a different claim from the contract making one.
  const body = html.replace(/<style>[\s\S]*?<\/style>/, "");
  assert.doesNotMatch(body, /--stylos|tokens\//);
});

// --- real previews (SPEC 0011 §5: a sample is real or it is absent) ----------

const PREVIEW = {
  tokensCss: ":root { --stylos-color-text-base: #1a2a3a; }",
  byId: new Map([["Checkbox Input", ".stylos-checkbox-input { color: var(--stylos-color-text-base); }"]]),
};

test("the real Icon contract renders string identifiers as drawings, never copy", () => {
  const icon = loadRegistry(repoRoot).find((entry) => entry.id === "Icon");
  assert.equal(icon.api.find((property) => property.name === "name").kind, "string");
  const html = sampleHtml(icon, { name: "check_circle" });
  assert.match(html, /<svg[^>]*data-name="check_circle"[^>]*><path /);
  assert.doesNotMatch(html, />check_circle</);
  assert.match(sampleHtml(icon, { name: "missing_mark" }), /<svg[^>]*><\/svg>/);
  assert.throws(() => sampleHtml(icon, { name: 42 }), /is a string/);
});

test("a string property without a resource renderer is not previewed as text", () => {
  const entry = legacy("Asset", { api: [{ name: "source", kind: "string" }] });
  assert.throws(() => sampleHtml(entry, { source: "resource_id" }), /no renderer for string property/);
});

test("the real Tooltip contract keeps its preview when content width is present", () => {
  const entry = loadRegistry(repoRoot).find((entry) => entry.id === "Tooltip");
  const preview = { tokensCss: "", byId: new Map([[entry.id, ".stylos-tooltip {}"]]) };
  const html = renderComponentPage(entry, pageContext([entry], { preview }));
  assert.match(html, /class="preview-hero"><span class="stylos-tooltip"[^>]*>Tooltip text<\/span>/);
  assert.doesNotMatch(html, /class="slot" style="width:/);
  const wrapping = sampleHtml(entry, {
    ...defaultAssignment(entry), type: "text", "content width": "16rem",
  });
  assert.match(wrapping, /style="--_stylos-tooltip-width:16rem"/);
  assert.doesNotMatch(wrapping, />[^<]*16rem/);
});

test("an implemented component opens on a live preview and ships its CSS", () => {
  const entry = contract();
  const html = renderComponentPage(entry, pageContext([entry], { resolveToken, preview: PREVIEW }));
  assert.match(html, /class="preview-hero"><span class="stylos-checkbox-input" data-size="extra small" data-is-checked="false" aria-hidden="true"><\/span>/);
  assert.match(html, /class="slot live"/);
  assert.doesNotMatch(html, /class="slot" style="width:/);
  assert.ok(html.includes(PREVIEW.tokensCss), "the token sheet is inlined");
  assert.ok(html.includes(PREVIEW.byId.get("Checkbox Input")), "the component's own CSS is inlined");
});

test("a component that is not implemented keeps its placeholders", () => {
  const entry = contract();
  const html = renderComponentPage(entry, pageContext([entry], { resolveToken }));
  assert.doesNotMatch(html, /class="slot live"|class="preview-hero"/);
  assert.match(html, /class="slot" style="width:/);
});

test("an assignment the contract refuses falls back to the placeholder", () => {
  const entry = withApi((api) => [
    {
      ...api[0],
      examples: [{ verdict: "dont", caption: "…", props: { "no such prop": "x" } }],
    },
    ...api.slice(1),
  ]);
  const html = renderComponentPage(entry, pageContext([entry], { resolveToken, preview: PREVIEW }));
  assert.match(html, /class="example-col dont">\s*<p class="verdict">✕ Do not<\/p>\s*<div class="canvas"><div class="ex"><div class="slot" style="width:/);
});

test("a live value row rides on the contract's defaults", () => {
  const entry = contract();
  const html = renderComponentPage(entry, pageContext([entry], { resolveToken, preview: PREVIEW }));
  // the `size: medium` row still carries the default `is checked`
  assert.match(html, /<span class="stylos-checkbox-input" data-size="medium" data-is-checked="false" aria-hidden="true"><\/span>/);
});

test("a boolean shows both states, and switches on the property it controls", () => {
  const entry = withApi((api) => [
    api[0],
    { name: "has note", kind: "boolean", default: false, controls: ["note"], description: "The gate." },
    { name: "note", kind: "text", default: "A hint", description: "The line." },
  ]);
  // This synthetic text-bearing control exercises the generic renderer;
  // Checkbox Input's real surface intentionally contains no visible text.
  entry.id = "Example Input";
  entry.name = entry.id;
  const preview = { tokensCss: "", byId: new Map([[entry.id, ""]]) };
  const html = renderComponentPage(entry, pageContext([entry], { resolveToken, preview }));
  assert.match(html, /class="val">false</);
  assert.match(html, /class="val">true</);
  assert.match(html, /data-has-note="true"/);
  // the `note` row renders with its gate on, so the line is actually visible
  assert.match(html, /data-has-note="true"[^>]*>A hint<\/span>/);
});

test("do and do-not examples sit in their own columns", () => {
  const entry = withApi((api) => [
    {
      ...api[0],
      examples: [
        { verdict: "do", props: { size: "medium" } },
        { verdict: "dont", caption: "…", props: { size: "extra small" } },
        { verdict: "do", props: { size: "extra small" } },
      ],
    },
    ...api.slice(1),
  ]);
  const html = renderComponentPage(entry, pageContext([entry], { resolveToken }));
  assert.deepEqual(
    [...html.matchAll(/class="example-col (do|dont)"/g)].map((m) => m[1]),
    ["do", "dont"],
    "one column per verdict, do first"
  );
  const doCol = html.slice(html.indexOf('class="example-col do"'), html.indexOf('class="example-col dont"'));
  assert.equal([...doCol.matchAll(/class="ex"/g)].length, 2, "both do-examples share the one field");
  assert.doesNotMatch(doCol, /Do not/);
});

test("the real Checkbox contract renders a static surface with its form properties", () => {
  const entry = loadRegistry(repoRoot).find(entry => entry.id === "Checkbox Input");
  const html = sampleHtml(entry, {...defaultAssignment(entry), "is checked":"mixed", "accessible name":"Select row", name:"rows", value:"42"});
  assert.match(html,/data-is-checked="mixed"/);
  // The root span is the surface; there is no inner surface element.
  assert.match(html,/aria-hidden="true"><\/span>$/);
  assert.doesNotMatch(html,/input-surface/);
  assert.doesNotMatch(html,/>Select row|>rows|>42|<input/);
});

test("Checkbox compositions preview the nested Input surface and only visible label text", () => {
  for (const id of ["Checkbox Label", "Checkbox Text"]) {
    const entry = loadRegistry(repoRoot).find(entry => entry.id === id);
    const html = sampleHtml(entry, {...defaultAssignment(entry),"label text":"Visible <copy>","accessible name":"Short name",name:"consent",value:"yes"});
    assert.match(html, /<span class="stylos-checkbox-input"[^>]*aria-hidden="true"><\/span>/);
    assert.match(html, /data-size="medium"/);
    // Label sets one line directly in the label; Text keeps its wrapping copy box.
    assert.match(html, id === "Checkbox Text" ? /stylos-checkbox-copy">Visible &lt;copy&gt;/ : /<\/span>Visible &lt;copy&gt;<\/span>$/);
    assert.doesNotMatch(html, /Short name|consent|yes|<input/);
  }
});

for (const variant of ["base", "outline", "ghost"]) {
const id = "Button";
test(`${id} ${variant} preview retains native semantics and escapes copy and form attributes`, () => {
  const entry = loadRegistry(repoRoot).find(entry => entry.id === id);
  const html = sampleHtml(entry, {...defaultAssignment(entry), variant, type:"submit",name:'intent"',value:'<publish>',state:"disabled","label text":"<Save>"});
  assert.match(html, /<button type="submit"/);
  assert.match(html, /name="intent&quot;" value="&lt;publish&gt;"/);
  assert.match(html, / disabled>&lt;Save&gt;<\/button>/);
  assert.throws(() => sampleHtml(entry,{onclick:()=>{}}), /cannot render an event callback/);
});
}

test("the real Link contract previews a medium native destination and removes it when disabled", () => {
  const entry = loadRegistry(repoRoot).find(entry => entry.id === "Link");
  const html = sampleHtml(entry, {...defaultAssignment(entry), href:"/destination", "label text":"Read <more>"});
  assert.match(html, /^<a class="stylos-link"/);
  assert.match(html, /data-size="medium"/);
  assert.match(html, /href="\/destination"/);
  assert.match(html, /<span class="stylos-link-content">Read &lt;more&gt;<\/span><\/a>$/);
  assert.doesNotMatch(html, /stylos-link-label|stylos-link-icon/);

  const expanded = sampleHtml(entry, {...defaultAssignment(entry), "has expanded hit area":true, "label text":"Read <more>"});
  assert.match(expanded, /<span class="stylos-link-content">Read &lt;more&gt;<\/span><\/a>$/);

  const disabled = sampleHtml(entry, {...defaultAssignment(entry), state:"disabled", href:"/destination"});
  assert.doesNotMatch(disabled, /href=/);
  assert.match(disabled, /aria-disabled="true" tabindex="-1"/);
});
