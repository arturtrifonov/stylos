#!/usr/bin/env node
// Builds the readable page for every component contract.
//
//   npm run components:view     # writes build/components/ and prints the count
//   npm run build               # writes them into the publishable tree, with the fonts
//
// One self-contained HTML file per entry, plus an index. Same constraints as
// the registry viewer (docs/specs/0002-registry-viewer.md): everything inlined,
// nothing fetched at build time or at open time, output gitignored and rebuilt
// rather than committed, opened from disk over file://. Links between pages are
// relative — including the one shared copy of the fonts under build/assets/ —
// so the whole tree can be copied or zipped and still work.
//
// This renders; it does not edit. The YAML is edited in an editor.
//
// Two things are worth knowing before changing anything here.
//
// **Token names are resolved, not printed.** `sizing_model` carries addresses
// into tokens/ — `box: "size/s-2_000"` — and the page shows the value with the
// name beside it. A table of bare names is unreadable and a table of bare
// numbers loses the scale; the reader needs to see 16 · 20 · 24 · 28 · 32 as a
// run *and* see that it is s-2_000 through s-4_000. The join happens here, on
// every build; nothing is transcribed. See docs/specs/0003-component-page.md §4.3.
//
// **The preview slot is the one deliberately unfinished thing.** Every place a
// rendered sample belongs gets a placeholder at the size the real render will
// take, measured from the same resolved tokens. Filling them means exporting
// from Figma, which is separate work; `previewSlot` is the only function that
// changes when it happens, and nothing structural moves.

import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

import {
  loadRegistry,
  derive,
  pagePathFor,
  figmaUrl,
  figmaSources,
  slugPath,
  insteadIds,
  LEVELS,
  MOTION_FIELDS,
} from "./lib/registry.mjs";
import { SIZING_TOKEN_FIELDS, createTokenResolver } from "./lib/sizing.mjs";
import { CHROME_CSS, renderSiteHeader, renderSiteFooter } from "./lib/chrome.mjs";
import { sampleHtml, defaultAssignment, buildPreviewAssets, wrapTablePreview } from "./lib/preview.mjs";
import { loadTheme, themeCss } from "./lib/theme.mjs";

// The page is opened by one person, from disk, on a wide screen, to read one
// contract end to end. So: hierarchy carried by type rather than by boxes, a
// single rail down the left for whatever names the thing beside it, one accent,
// monospace wherever a string is an identifier rather than prose, and
// accessibility findings set in the outer column where they can be seen while
// scanning and stepped over while reading. Every colour is declared for both
// schemes and again for print. Nothing is behind an interaction, because it
// will be printed. See docs/specs/0003-component-page.md §4.5.
const CSS = `
/* The palette, the radii, the type scale and the two families are resolved
   from tokens/ by tools/lib/theme.mjs and emitted above this block. What is
   left here is the page's own vocabulary — a verdict, a finding, a rail — said
   in terms of those, so that one name changes in one place. */
:root {
  --do: var(--ok);
  --dont: var(--bad);
  --warning: var(--warn);
  --fail: var(--bad);
  --open: var(--accent);
  --requires: var(--info);
  --rail: 15rem;
  --measure: 68ch;
}

* { box-sizing: border-box; }
html { -webkit-text-size-adjust: 100%; }
body {
  margin: 0 auto;
  padding: 2.75rem 3rem 7rem;
  max-width: 80rem;
  background: var(--bg);
  color: var(--fg);
  font: 400 var(--text-body)/1.6 var(--font-sans);
  font-feature-settings: "kern", "liga";
  -webkit-font-smoothing: antialiased;
}
p { margin: 0 0 .7em; max-width: var(--measure); }
p:last-child { margin-bottom: 0; }
a { color: var(--accent); text-decoration-thickness: 1px; text-underline-offset: .18em; }
ul { margin: 0; padding-left: 1.1em; max-width: var(--measure); }
li { margin-bottom: .3em; }

.mono, code {
  font-family: var(--font-mono);
  font-size: .88em;
  font-variant-ligatures: none;
}
.quiet { color: var(--fg-quiet); }
.faint { color: var(--fg-faint); }
.caps {
  font-size: var(--text-micro);
  font-weight: 600;
  letter-spacing: .1em;
  text-transform: uppercase;
}

/* One rail down the left names whatever sits beside it — a section, a
   property. Everything on the page hangs off the same two columns. */
.band {
  display: grid;
  grid-template-columns: var(--rail) minmax(0, 1fr);
  column-gap: 2.5rem;
  padding-top: 1.6rem;
  margin-top: 1.6rem;
  border-top: 1px solid var(--rule);
}
.band > .label { margin: 0; }
.band > .label .name { display: block; }

.back { display: inline-flex; align-items: center; gap: .5rem; margin-bottom: 2.4rem; font-size: var(--text-meta); color: var(--fg-quiet); text-decoration: none; }
.back:hover { color: var(--accent); }
.back .logo { display: block; width: 62px; height: auto; color: var(--brand); }

.masthead { margin-bottom: .5rem; }
h1 {
  margin: 0 0 .3rem;
  font-size: var(--text-title);
  font-weight: 650;
  line-height: 1.08;
  letter-spacing: -.022em;
}
.summary {
  font-size: var(--text-section);
  line-height: 1.35;
  color: var(--fg-quiet);
  max-width: 34ch;
  margin-bottom: 1.1rem;
  letter-spacing: -.01em;
}
.badges { display: flex; flex-wrap: wrap; align-items: baseline; gap: .6rem; color: var(--fg-faint); }
.badges .sep { color: var(--rule-strong); }
.family { font-size: var(--text-meta); color: var(--fg-quiet); margin-top: .9rem; }

h2 { margin: 0; font-size: var(--text-small); font-weight: 700; letter-spacing: .1em; text-transform: uppercase; color: var(--fg-faint); }

/* Use when / do not use when. The mark is the scannable part; the verdict word
   carries the colour so the list reads as two kinds of statement. */
.verdicts { list-style: none; padding: 0; max-width: none; }
.verdicts li { display: grid; grid-template-columns: 1.4em minmax(0, var(--measure)); margin-bottom: .55em; }
.verdicts .mark { font-weight: 700; }
.verdicts .lead { font-weight: 600; }
.verdicts .do .mark, .verdicts .do .lead { color: var(--do); }
.verdicts .dont .mark, .verdicts .dont .lead { color: var(--dont); }

/* A finding is set quietly: a coloured status word, a criterion in monospace,
   the note as ordinary text. No fill, no border, no shouting. */
.finding { margin-bottom: 1rem; max-width: var(--measure); }
.finding:last-child { margin-bottom: 0; }
.finding .status { color: var(--tone, var(--fg-quiet)); margin-right: .5rem; }
.finding .criterion { color: var(--fg-faint); }
.finding p { margin: .15em 0 0; }
.t-warning { --tone: var(--warning); }
.t-fail { --tone: var(--fail); }
.t-open { --tone: var(--open); }
.t-requires { --tone: var(--requires); }

/* One property. Identity in the rail, values beside it, and each value's
   finding in a third column that a reader going straight down the value list
   never has to cross. */
.property { border-top: 1px solid var(--rule); padding-top: 1.3rem; margin-top: 1.3rem; }
.property.first { border-top: 0; }
.property > .label .name { font-size: var(--text-lead); font-weight: 600; letter-spacing: -.01em; }
.property > .label .kind { color: var(--fg-faint); margin-top: .15rem; }
.property > .label .default { font-size: var(--text-meta); color: var(--fg-quiet); margin-top: .5rem; }
.property > .label .controls { font-size: var(--text-meta); color: var(--fg-quiet); margin-top: .5rem; }
.property > .label .desc { font-size: var(--text-meta); line-height: 1.55; color: var(--fg-quiet); margin-top: .7rem; }
.property > .label .finding { margin-top: .9rem; font-size: var(--text-meta); }

/* One panel per property, every value on it. The panel is one grid and each
   row spans it on subgrid, so the samples share a column and the assignments
   line up down the page — the reading the owner asked for: components on one
   field, parameters on one vertical. */
.values {
  display: grid;
  /* The component's field first and widest — the render is the subject and
     it gets the air; the assignment is set small and quiet a track away, so
     a two-dot indicator is not crowded by its own caption. */
  grid-template-columns: minmax(15rem, 22rem) minmax(0, 20ch) minmax(0, 1fr);
  column-gap: 2.5rem;
  padding: .35rem 1.5rem;
  border: 1px solid var(--rule);
  border-radius: var(--radius-sm);
  background: var(--bg);
}
.value {
  grid-column: 1 / -1;
  display: grid;
  grid-template-columns: subgrid;
  align-items: center;
  padding: .7rem 0;
  border-bottom: 1px solid var(--rule);
}
.value:last-of-type { border-bottom: 0; }
.value .assign { font-family: var(--font-mono); font-size: var(--text-small); color: var(--fg-faint); }
.value .assign .val { font-weight: 500; color: var(--fg-quiet); }
.value .aside { font-size: var(--text-meta); line-height: 1.5; color: var(--fg-quiet); padding: .15rem 0; min-width: 0; }
.value .aside .status { color: var(--tone, var(--fg-quiet)); margin-right: .4rem; }
.value .aside .criterion { color: var(--fg-faint); }
/* One line per remark, the rest a click away — a paragraph in the aside makes
   the row about the paragraph instead of the component. The line is a
   <details> summary washed with the sunken background so it reads as
   clickable; the full text opens as a small popover under it. No script:
   the disclosure is the browser's own. */
.value .aside .clip { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.value .aside .clip-label { color: var(--fg-faint); }
.value .aside .note { position: relative; }
.value .aside .note + .note, .value .aside .note + .flat, .value .aside .flat + .note { margin-top: .25em; }
.value .aside .note summary {
  display: flex;
  align-items: baseline;
  min-width: 0;
  list-style: none;
  cursor: pointer;
  background: var(--bg-sunken);
  border-radius: var(--radius-xs);
  padding: .12em .55em;
}
.value .aside .note summary::-webkit-details-marker { display: none; }
.value .aside .note summary:hover { background: var(--bg-raised); }
.value .aside .note[open] summary { background: var(--bg-raised); }
.value .aside .note .pop {
  position: absolute;
  top: calc(100% + 6px);
  right: 0;
  z-index: 30;
  width: min(46ch, 70vw);
  background: var(--bg);
  border: 1px solid var(--rule-strong);
  border-radius: var(--radius-md);
  padding: .8rem 1rem;
  box-shadow: 0 10px 28px rgb(0 0 0 / .16);
  color: var(--fg);
  white-space: normal;
  line-height: 1.55;
}
.value .aside .note .pop p { margin: 0; }
.value .aside .note .pop p + p { margin-top: .55em; }
.value .aside .flat { display: block; padding: .12em 0; }

/* The placeholder a rendered sample will replace. Dimensions come from the
   contract's own tokens, so nothing about the layout moves when it does. */
.slot {
  display: flex;
  align-items: center;
  overflow: hidden;
  padding: 0 2px;
  border: 1px dashed var(--rule-strong);
  border-radius: var(--radius-xs);
  color: var(--fg-faint);
  font-family: var(--font-mono);
  font-size: 8.5px;
  line-height: 1;
  flex: none;
}
.slot span { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
/* The live slot is the component itself, bare — no box of its own, because a
   border around a Label reads as part of the Label. The ground it stands on
   is the panel (.values, .canvas), which is the page's own surface: the
   render is the truth about the size and the colour, and nothing may frame
   it into looking like something else. */
.slot.live {
  width: auto;
  height: auto;
  min-height: 26px;
  padding: 0;
  border: 0;
  background: none;
  overflow: visible;
  color: var(--fg);
  font: 400 var(--text-body)/1.4 var(--font-sans);
}
.preview .preview-hero {
  display: flex;
  align-items: center;
  padding: 1.8rem 1.6rem;
  border: 1px solid var(--rule);
  border-radius: var(--radius-sm);
  background: var(--bg);
}

.examples { margin-top: 1.2rem; display: grid; grid-template-columns: repeat(auto-fit, minmax(19rem, 1fr)); gap: 1.6rem; align-items: start; }
.example-col { min-width: 0; }
.example-col .verdict { font-weight: 600; font-size: var(--text-meta); margin-bottom: .45rem; }
.example-col.do .verdict { color: var(--do); }
.example-col.dont .verdict { color: var(--dont); }
/* One field per verdict, the examples on it separated the way the value rows
   are — the same white ground, so the component stands on the page rather
   than in a box of unclear ownership. */
.example-col .canvas {
  padding: .2rem 1.2rem;
  border: 1px solid var(--rule);
  border-radius: var(--radius-sm);
  background: var(--bg);
}
.example-col .ex { padding: .9rem 0; border-bottom: 1px solid var(--rule); }
.example-col .ex:last-child { border-bottom: 0; }
.example-col .caption { font-size: var(--text-meta); line-height: 1.5; color: var(--fg-quiet); margin-top: .55rem; }

/* The sizing run. The resolved value leads and the token name sits under it:
   the numbers make the run legible as a run, the names say where they came
   from. Neither reads on its own. */
.axes { display: flex; flex-wrap: wrap; gap: 0 2rem; margin-bottom: .9rem; }
.axes div { font-size: var(--text-meta); }
.axes .k { color: var(--fg-faint); margin-right: .4em; }
.axes .v { font-family: var(--font-mono); font-size: var(--text-meta); }
.scroll { overflow-x: auto; margin-top: 1.1rem; }
table.run { border-collapse: collapse; }
table.run th, table.run td { text-align: left; padding: .5rem 2rem .5rem 0; vertical-align: baseline; white-space: nowrap; }
table.run thead th { border-bottom: 1px solid var(--rule-strong); padding-bottom: .35rem; }
table.run thead .col { display: block; font-size: var(--text-small); font-weight: 600; letter-spacing: .08em; text-transform: uppercase; color: var(--fg-quiet); }
table.run thead .from { display: block; font-size: var(--text-micro); letter-spacing: .02em; color: var(--fg-faint); font-weight: 400; text-transform: none; }
table.run tbody td { border-bottom: 1px solid var(--rule); }
table.run tbody tr:last-child td { border-bottom: 0; }
table.run .size { font-family: var(--font-mono); font-size: var(--text-meta); }
table.run .value-px { display: block; font-size: var(--text-body); font-variant-numeric: tabular-nums; }
table.run .token { display: block; font-family: var(--font-mono); font-size: var(--text-micro); color: var(--fg-faint); margin-top: .1rem; }

/* Notes about the Figma implementation, and the motion facts. Both are set
   quieter than the contract around them: neither constrains an implementation,
   and a reader must not take either for a requirement. */
ul.remarks { list-style: none; padding: 0; max-width: var(--measure); }
ul.remarks li { position: relative; padding-left: 1.1rem; color: var(--fg-quiet); margin-bottom: .55rem; }
ul.remarks li:last-child { margin-bottom: 0; }
ul.remarks li::before { content: "—"; position: absolute; left: 0; color: var(--fg-faint); }

dl.facts { display: grid; grid-template-columns: auto minmax(0, 1fr); gap: .3rem 1.5rem; margin: 0; font-size: var(--text-meta); }
dl.facts dt { color: var(--fg-faint); }
dl.facts dd { margin: 0; }
ul.inline { list-style: none; padding: 0; margin: 0; display: flex; flex-wrap: wrap; gap: .1rem 1rem; }
ul.inline li { margin: 0; }
.unwritten { color: var(--fg-quiet); }
.notes { margin-top: 1rem; font-size: var(--text-meta); color: var(--fg-quiet); }

.index-list { list-style: none; padding: 0; max-width: none; }
.index-list li { display: grid; grid-template-columns: minmax(0, 18rem) 6rem minmax(0, 1fr); column-gap: 1.5rem; padding: .3rem 0; border-bottom: 1px solid var(--rule); }
.index-list li:last-child { border-bottom: 0; }
.index-list a { text-decoration: none; font-weight: 500; }
.index-list a:hover { text-decoration: underline; }
.index-list .role { font-size: var(--text-meta); color: var(--fg-faint); }
.index-list .blurb { font-size: var(--text-meta); color: var(--fg-quiet); }

/* One breakpoint, and only so a narrow window does not break: the rail becomes
   a heading above what it named. */
@media (max-width: 60rem) {
  body { padding: 1.5rem 1.25rem 4rem; }
  :root { --measure: none; }
  .band { grid-template-columns: minmax(0, 1fr); }
  .band > .label { margin-bottom: .8rem; }
  .value { grid-template-columns: auto minmax(0, 1fr); row-gap: .3rem; }
  .value .aside { grid-column: 1 / -1; }
  h1 { font-size: var(--text-section); }
}

@media print {
  :root {
    --bg: #ffffff; --fg: #000000; --fg-quiet: #333333; --fg-faint: #555555;
    --rule: #d0d0d0; --rule-strong: #909090; --accent: #000000; --brand: #000000;
    --ok: #14532d; --bad: #7f1d1d; --warn: #713f12; --info: #164e63;
    --open: #1e1b4b;
  }
  body { max-width: none; padding: 0; font-size: 10.5pt; }
  a { text-decoration: none; }
  .back { display: none; }
  /* A band can be a page long, so only the things that must not be split are
     kept whole: one property, one example, one row of the run. */
  .property, .example, table.run tr, .value { break-inside: avoid; }
  h1, h2 { break-after: avoid; }
}
`;

const KIND_GLYPHS = {
  variant: "◇",
  boolean: "◧",
  text: "T",
  string: "S",
  number: "N",
  instance: "▣",
  event: "↗",
};

// What a rendered sample takes where the contract cannot say: a property that
// is not `size` has no run behind it, and neither does an entry with no
// sizing model. Only ever used when the tokens cannot answer.
const FALLBACK_SLOT = { width: 168, height: 22 };
const SLOT_WIDTH_WHEN_NOT_FIXED = 168;

// A column per key the rows carry, in the order a reader compares them: the
// box first because it is the component, then the gap, then the type. The
// second line names the collection each is resolved against — `size/s-2_000`
// is a dimension and `size/0_750` is a font measure, and the field is the only
// thing that says which.
const RUN_COLUMNS = [
  ["size", "Size"],
  ["box", "Box"],
  ["gap", "Gap"],
  ["font_size", "Font size"],
  ["line_height", "Line height"],
];

const ESCAPES = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };

/** Every string out of the YAML goes through here. No field is trusted markup. */
export function esc(value) {
  return String(value ?? "").replace(/[&<>"']/g, (c) => ESCAPES[c]);
}

/**
 * Prose out of the YAML, escaped, with the one bit of markup the entries
 * actually use: backticks around a token, a property or a value. Rendered as
 * the mono span rather than printed — a literal backtick on the page is the
 * file format showing through.
 */
function prose(text) {
  return esc(text).replace(/`([^`]+)`/g, '<span class="mono">$1</span>');
}

/** A prose field is one line in the file by necessity; it is a paragraph here. */
function paragraph(text, className) {
  return `<p${className ? ` class="${className}"` : ""}>${prose(text)}</p>`;
}

/**
 * The placeholder that stands where a rendered sample belongs.
 *
 * It carries the assignment it would render and takes the dimensions the real
 * render would take, so that swapping in an exported image changes nothing
 * structural. This is the only unfinished thing on the page and the only
 * function that has to change when it is finished.
 */
export function previewSlot(entry, assignment, resolveToken, live = false) {
  // The real render, where the component is implemented (SPEC 0011 §5): the
  // shipped CSS is on the page, so the DOM-contract markup is the preview.
  // An assignment the contract refuses — a registry example is the contract's
  // to state, not this function's to correct — falls back to the placeholder.
  if (live) {
    try {
      // The row's assignment rides on top of the contract's defaults: a tone
      // row still needs the default count to have anything to paint, and a
      // boolean row needs the rest of the component around it.
      return `<div class="slot live">${wrapTablePreview(entry, sampleHtml(entry, { ...defaultAssignment(entry), ...assignment }))}</div>`;
    } catch {
      // fall through to the placeholder
    }
  }

  const { width, height } = slotSize(entry, assignment.size, resolveToken);
  const text = Object.entries(assignment)
    .map(([name, value]) => `${name}=${value}`)
    .join(", ");
  return (
    `<div class="slot" style="width:${width}px;height:${height}px" title="${esc(text)}">` +
    `<span>${esc(text)}</span></div>`
  );
}

/**
 * What one render measures, from the contract's own tokens.
 *
 * Height is the taller of the box and the line box — which is what the
 * contracts' `intent` fields say, and why no height is recorded: `Checkbox
 * Text` at extra small is 18 because its line box is, while `Checkbox Label`
 * at extra small is 16 because its box is. Width is the box only where the
 * horizontal axis is fixed; anything hugging or filling is sized by its
 * content or its parent, and the contract does not know either.
 */
function slotSize(entry, sizeValue, resolveToken) {
  const rows = Array.isArray(entry.sizingModel?.sizes) ? entry.sizingModel.sizes : [];
  const row = rows.find((candidate) => candidate?.size === sizeValue) ?? rows[0];
  if (!row) return { ...FALLBACK_SLOT };

  const box = number(resolveToken("box", row.box));
  const lineBox = number(resolveToken("line_height", row.line_height));
  const height = Math.max(box ?? 0, lineBox ?? 0) || FALLBACK_SLOT.height;
  const width =
    entry.sizingModel?.horizontal === "fixed" ? (box ?? FALLBACK_SLOT.width) : SLOT_WIDTH_WHEN_NOT_FIXED;
  return { width, height };
}

function number(value) {
  return typeof value === "number" ? value : null;
}

/**
 * The assignment a value row stands for: this property at this value, and
 * every other at its default. The varied property comes first because it is
 * what the row is about, and the slot is narrow enough that whatever comes
 * last is what gets cut.
 */
function assignmentFor(entry, property, value) {
  const assignment = { [property.name]: value };
  // A boolean that `controls` this property gates whether it draws at all —
  // a row about `additional text` with the line switched off shows nothing.
  // The row is about the property, so its gate is on.
  for (const other of entry.api) {
    if (other?.kind !== "boolean" || other.name === property.name) continue;
    if (Array.isArray(other.controls) && other.controls.includes(property.name)) {
      assignment[other.name] = true;
    }
  }
  for (const other of entry.api) {
    if (other?.kind !== "variant" || other.name === property.name) continue;
    if (other.default !== undefined) assignment[other.name] = other.default;
  }
  return assignment;
}

/**
 * The rows a property without a variant list shows. A boolean has exactly two
 * states and shows both; a text property shows its default and up to two more
 * values borrowed from its own do-examples — free text has no value list to
 * mirror, and the examples are the values the contract already vouches for.
 */
function valueRowsFor(property) {
  if (property.kind === "boolean") return [{ value: false }, { value: true }];

  const seen = new Set();
  const rows = [];
  const add = (value) => {
    if (value === undefined || seen.has(value)) return;
    seen.add(value);
    rows.push({ value });
  };
  add(property.default);
  for (const example of Array.isArray(property.examples) ? property.examples : []) {
    if (example.verdict === "dont") continue;
    add(example.props?.[property.name]);
  }
  return rows.slice(0, 3);
}

function findingBlock(finding, className = "finding") {
  const status = finding?.status ?? "open";
  const parts = [`<div class="${className} t-${esc(status)}">`];
  parts.push(`<span class="status caps">${esc(status)}</span>`);
  if (finding?.criterion) parts.push(`<span class="criterion mono">${esc(finding.criterion)}</span>`);
  if (finding?.note) parts.push(paragraph(finding.note));
  parts.push("</div>");
  return parts.join("");
}

/** `Checkbox Input` → `../checkbox-input.html`, from a page one directory deep. */
function linkTo(fromId, toId) {
  return "../".repeat(slugPath(fromId).split("/").length - 1) + pagePathFor(toId);
}

function componentLink(fromId, toId, known) {
  if (!known.has(toId)) return `<span class="faint">${esc(toId)}</span>`;
  return `<a href="${esc(linkTo(fromId, toId))}">${esc(toId)}</a>`;
}

/** One row of the page's two columns: what it is, and the thing itself. */
function band(label, body, className = "") {
  return `<section class="band ${className}">
<div class="label"><h2>${esc(label)}</h2></div>
<div class="body">${body}</div>
</section>`;
}

// --- Sections --------------------------------------------------------------
//
// Each returns "" where the fields it is about are absent. A section with
// nothing in it is not a heading over a blank space; it is not there.

function renderHeader(entry, context) {
  const badges = [entry.level, entry.status, entry.version && `v ${entry.version}`].filter(Boolean);
  const row = badges
    .map((badge) => `<span class="caps">${esc(badge)}</span>`)
    .join('<span class="sep">·</span>');

  const siblings = context.family.get(entry.family)?.filter((id) => id !== entry.id) ?? [];
  const family =
    siblings.length > 0
      ? `<p class="family">${esc(entry.family)} family: ${siblings
          .map((id) => componentLink(entry.id, id, context.known))
          .join(", ")}</p>`
      : "";

  return `<header class="masthead">
<h1>${esc(entry.name)}</h1>
${entry.summary ? paragraph(entry.summary, "summary") : ""}
<div class="badges">${row}</div>
${family}
</header>`;
}

function renderPurpose(entry) {
  if (!entry.purpose) return "";
  return band("Purpose", paragraph(entry.purpose));
}

function renderUseWhen(entry, context) {
  if (entry.useWhen.length === 0 && entry.doNotUseWhen.length === 0) return "";

  const rows = [
    ...entry.useWhen.map(
      (text) =>
        `<li class="do"><span class="mark">✓</span><span><span class="lead">Use when</span> ${esc(
          text
        )}</span></li>`
    ),
    ...entry.doNotUseWhen.map((avoid) => {
      const alternatives = insteadIds(avoid);
      const instead =
        alternatives.length > 0
          ? ` <span class="faint">Instead:</span> ${alternatives
              .map((id) => componentLink(entry.id, id, context.known))
              .join(", ")}`
          : "";
      return `<li class="dont"><span class="mark">✕</span><span><span class="lead">Do not use when</span> ${esc(
        avoid?.text
      )}${instead}</span></li>`;
    }),
  ];

  return band("Use when / do not use when", `<ul class="verdicts">${rows.join("")}</ul>`);
}

// Above the API rather than below it: a `requires` is an obligation on whoever
// embeds the component, and an obligation buried under the property list is one
// nobody read.
function renderRequirements(entry) {
  if (entry.a11y.length === 0) return "";
  return band("Requirements", entry.a11y.map((finding) => findingBlock(finding)).join(""));
}

function renderValueRow(entry, property, value, resolveToken, live = false) {
  const slot = previewSlot(entry, assignmentFor(entry, property, value.value), resolveToken, live);
  const label =
    `<span class="assign"><span class="faint">${esc(property.name)}:</span> ` +
    `<span class="val">${esc(value.value)}</span></span>`;

  // Set in the outer column, one line per value, so the row stays the height
  // of the component. The line is the trigger and everything the value has to
  // say — the a11y note, the note, the rationale — is one popover a click
  // away, via <details>, so the page keeps its no-script rule. An a11y
  // finding's title — the status and the criterion — outranks any prose as
  // the line; without one, the first remark is the line.
  const remarks = [];
  if (value.a11y?.note) remarks.push(prose(value.a11y.note));
  if (value.note) remarks.push(prose(value.note));
  if (value.rationale) remarks.push(`<span class="clip-label">Why it ships — </span>${prose(value.rationale)}`);
  const body = remarks.map((remark) => `<p>${remark}</p>`).join("");

  let summary = "";
  if (value.a11y) {
    summary =
      `<span class="status caps">a11y ${esc(value.a11y.status)}</span>` +
      (value.a11y.criterion ? ` <span class="criterion mono">${esc(value.a11y.criterion)}</span>` : "");
  } else if (value.note) {
    summary = `<span class="clip">${prose(value.note)}</span>`;
  } else if (value.rationale) {
    summary = `<span class="clip"><span class="clip-label">Why it ships — </span>${prose(value.rationale)}</span>`;
  }

  const aside = !summary
    ? []
    : [
        body
          ? `<details class="note"><summary>${summary}</summary><div class="pop">${body}</div></details>`
          : `<span class="flat">${summary}</span>`,
      ];

  const tone = value.a11y ? ` t-${esc(value.a11y.status)}` : "";
  return `<div class="value${tone}">${slot}${label}<div class="aside">${aside.join("")}</div></div>`;
}

function renderExamples(entry, property, resolveToken, live = false) {
  const examples = Array.isArray(property.examples) ? property.examples : [];
  if (examples.length === 0) return "";

  const item = (example) => {
    const props = example.props ?? {};
    // What the example sets comes first: it is the point of the example, and
    // the slot is narrow enough that what comes last is what gets cut.
    const assignment = { ...props, ...assignmentFor(entry, property, property.default ?? "") };
    for (const name of Object.keys(props)) assignment[name] = props[name];

    return `<div class="ex">${previewSlot(entry, assignment, resolveToken, live)}${
      example.caption ? paragraph(example.caption, "caption") : ""
    }</div>`;
  };

  // Two columns, two verdicts, one heading each: everything to do on the
  // left, everything not to on the right, the examples inside separated by
  // the same hairline the value rows use.
  const column = (list, cls, title) =>
    list.length > 0
      ? `<div class="example-col ${cls}">
<p class="verdict">${title}</p>
<div class="canvas">${list.map(item).join("")}</div>
</div>`
      : "";

  return `<div class="examples">${column(
    examples.filter((example) => example.verdict !== "dont"),
    "do",
    "✓ Do"
  )}${column(
    examples.filter((example) => example.verdict === "dont"),
    "dont",
    "✕ Do not"
  )}</div>`;
}

function renderProperty(entry, property, resolveToken, first = false, live = false) {
  const label = [
    `<span class="name mono">${esc(property.name)}</span>`,
    `<div class="kind caps">${esc(KIND_GLYPHS[property.kind] ?? "·")} ${esc(property.kind ?? "")}</div>`,
  ];
  if (property.default !== undefined) {
    label.push(`<div class="default">Default <span class="mono">${esc(property.default)}</span></div>`);
  }
  if (Array.isArray(property.controls) && property.controls.length > 0) {
    label.push(
      `<div class="controls">Controls ${property.controls
        .map((name) => `<span class="mono">${esc(name)}</span>`)
        .join(", ")}</div>`
    );
  }
  if (property.description) label.push(`<div class="desc">${prose(property.description)}</div>`);
  if (property.a11y) label.push(findingBlock(property.a11y));

  // A variant shows its list; a boolean shows both states; text shows the
  // default and what its own do-examples vouch for (valueRowsFor).
  const values = Array.isArray(property.values) && property.values.length > 0 ? property.values : valueRowsFor(property);
  const body = values.map((value) => renderValueRow(entry, property, value, resolveToken, live)).join("");

  return `<div class="band property${first ? " first" : ""}">
<div class="label">${label.join("")}</div>
<div class="body">${body ? `<div class="values">${body}</div>` : ""}${renderExamples(entry, property, resolveToken, live)}</div>
</div>`;
}

function renderApi(entry, resolveToken, live = false) {
  if (entry.api.length === 0) return "";

  const count =
    entry.variants && typeof entry.variants.count === "number"
      ? `<p class="quiet">${esc(entry.variants.count)} variants${
          entry.variants.complete_cross_product === true ? ", a complete cross product" : ""
        } across ${entry.api.length} propert${entry.api.length === 1 ? "y" : "ies"}.</p>`
      : `<p class="quiet">${entry.api.length} propert${
          entry.api.length === 1 ? "y" : "ies"
        }, in the order the component exposes them.</p>`;

  return (
    band("Public API", count) +
    entry.api
      .map((property, index) => renderProperty(entry, property, resolveToken, index === 0, live))
      .join("")
  );
}

/**
 * `sizes[]` as a run. The resolved value is the primary reading and the token
 * name is the address beneath it — bare names are unreadable and bare numbers
 * lose the scale (docs/specs/0003-component-page.md §4.3).
 */
function renderRun(rows, resolveToken) {
  const present = new Set(rows.flatMap((row) => Object.keys(row ?? {})));
  const columns = [
    ...RUN_COLUMNS.filter(([key]) => present.has(key)),
    // A key the schema has grown since this file was written still gets a
    // column rather than being dropped silently.
    ...[...present]
      .filter((key) => !RUN_COLUMNS.some(([known]) => known === key))
      .map((key) => [key, key.replace(/_/g, " ")]),
  ];

  const head = columns
    .map(([key, label]) => {
      const from = SIZING_TOKEN_FIELDS.get(key);
      return `<th scope="col"><span class="col">${esc(label)}</span>${
        from ? `<span class="from">${esc(from)}</span>` : ""
      }</th>`;
    })
    .join("");

  const body = rows
    .map((row) => {
      const cells = columns
        .map(([key]) => {
          const raw = row?.[key];
          if (raw === undefined) return "<td></td>";
          if (key === "size") return `<td class="size">${esc(raw)}</td>`;
          if (!SIZING_TOKEN_FIELDS.has(key)) return `<td class="mono">${esc(raw)}</td>`;

          const value = resolveToken(key, raw);
          return `<td><span class="value-px">${
            value === undefined ? "—" : `${esc(value)}<span class="faint"> px</span>`
          }</span><span class="token">${esc(raw)}</span></td>`;
        })
        .join("");
      return `<tr>${cells}</tr>`;
    })
    .join("");

  return `<div class="scroll"><table class="run">
<thead><tr>${head}</tr></thead>
<tbody>${body}</tbody>
</table></div>`;
}

function renderSizing(entry, resolveToken) {
  const sizing = entry.sizingModel;
  if (!sizing) return "";

  const axes = [
    ["Horizontal", sizing.horizontal],
    ["Vertical", sizing.vertical],
    ["Width adjustment", typeof sizing.adjustable?.horizontal === "boolean" ? (sizing.adjustable.horizontal ? "Allowed" : "Not allowed") : undefined],
    ["Height adjustment", typeof sizing.adjustable?.vertical === "boolean" ? (sizing.adjustable.vertical ? "Allowed" : "Not allowed") : undefined],
  ].filter(([, value]) => value !== undefined);

  const parts = [];
  if (axes.length > 0) {
    parts.push(
      `<div class="axes">${axes
        .map(([term, value]) => `<div><span class="k">${esc(term)}</span><span class="v">${esc(value)}</span></div>`)
        .join("")}</div>`
    );
  }
  if (sizing.intent) parts.push(paragraph(sizing.intent));

  const rows = Array.isArray(sizing.sizes) ? sizing.sizes : [];
  if (rows.length > 0) parts.push(renderRun(rows, resolveToken));

  return band("Sizing and type", parts.join(""));
}

// The block records that the component is animated at all, that it loops, and
// which property carries it — never a duration or a curve, which are how one
// implementation runs the idea (registry/README.md). `intent` is why a stopped
// instance is wrong, and it is the part the contract owns.
function renderMotion(entry) {
  const motion = entry.motion;
  if (!motion) return "";

  const facts = MOTION_FIELDS.filter((field) => field !== "intent")
    .map((field) => [field, motion[field]])
    .filter(([, value]) => value !== undefined && value !== null)
    .map(([field, value]) => [field === "drives" ? "Drives" : "Loops", String(value)]);

  const parts = [];
  if (facts.length > 0) {
    parts.push(
      `<div class="axes">${facts
        .map(([term, value]) => `<div><span class="k">${esc(term)}</span><span class="v">${esc(value)}</span></div>`)
        .join("")}</div>`
    );
  }
  if (motion.intent) parts.push(paragraph(motion.intent));
  if (parts.length === 0) return "";

  return band("Motion", parts.join(""));
}

// How the Figma library happens to implement this component, where that would
// otherwise be read as a requirement. Nothing here constrains @stylos/ui, which
// is why it sits below the contract rather than inside it.
function renderFigmaNotes(entry) {
  if (entry.figmaNotes.length === 0) return "";
  return band(
    "Notes on the Figma implementation",
    `<ul class="remarks">${entry.figmaNotes.map((note) => `<li>${esc(note)}</li>`).join("")}</ul>`
  );
}

function renderLimitations(entry) {
  if (entry.limitations.length === 0) return "";
  return band("Limitations", `<ul>${entry.limitations.map((text) => `<li>${esc(text)}</li>`).join("")}</ul>`);
}

function renderRelations(entry, context) {
  const relations = [
    ["Composed from", entry.children],
    ["Used inside", entry.parents],
    ["Uses, in Figma", entry.uses],
    ["Used by, in Figma", entry.usedBy],
  ].filter(([, ids]) => ids.length > 0);
  if (relations.length === 0) return "";

  return band(
    "Relations",
    `<dl class="facts">${relations
      .map(
        ([term, ids]) =>
          `<dt>${esc(term)}</dt><dd><ul class="inline">${ids
            .map((id) => `<li>${componentLink(entry.id, id, context.known)}</li>`)
            .join("")}</ul></dd>`
      )
      .join("")}</dl>`
  );
}

function renderRecord(entry, context) {
  const representations = figmaSources(entry.figma).filter(source => figmaUrl(source));
  const facts = [
    [
      "Figma",
      representations.length ? representations.map(source =>
        `<a href="${esc(figmaUrl(source))}" rel="noreferrer">${esc(source.name ?? `node ${source.node_id}`)}</a>` +
        (source.value ? ` <span class="mono">${esc(source.value)}</span>` : "") +
        (source.last_verified ? ` <span class="faint">· last verified ${esc(source.last_verified)}</span>` : "")
      ).join("<br>") : entry.figma?.not_drawn ? `Not drawn. ${esc(entry.figma.not_drawn)}` : null,
    ],
    ["Id", entry.id && `<span class="mono">${esc(entry.id)}</span>`],
    ["Role", entry.role && `<span class="mono">${esc(entry.role)}</span>`],
    // The semantic structure it stands for, or "no semantic html" — a value,
    // and the reason a whole a11y paragraph is missing where the element
    // already supplies what it would have said (registry/README.md).
    ["HTML", entry.html && `<span class="mono">${esc(entry.html)}</span>`],
    ["Family", entry.family && `<span class="mono">${esc(entry.family)}</span>`],
    [
      "Flow behaviour",
      entry.flowBehavior.length > 0 ? `<span class="mono">${esc(entry.flowBehavior.join(", "))}</span>` : null,
    ],
    ["Entry", `<span class="mono">${esc(entry.file)}</span>`],
  ].filter(([, value]) => value);

  const parts = [`<dl class="facts">${facts.map(([term, value]) => `<dt>${esc(term)}</dt><dd>${value}</dd>`).join("")}</dl>`];

  if (entry.notes) parts.push(`<p class="notes">${esc(entry.notes)}</p>`);

  if (entry.import) {
    parts.push(
      `<p class="faint" style="margin-top:1rem">Airtable import, ${esc(
        context.importDate
      )} — history, not status</p><dl class="facts">${Object.entries(entry.import)
        .map(([key, value]) => `<dt>${esc(key)}</dt><dd class="mono">${esc(value)}</dd>`)
        .join("")}</dl>`
    );
  }

  return band("Record", parts.join(""));
}

// Most entries carry the inventory record and nothing else. The page says so
// once, plainly, and then renders what is there — it does not fill the sections
// with "not specified".
function renderUnwritten(entry) {
  if (entry.api.length > 0 || entry.summary || entry.purpose) return "";
  return band(
    "Contract",
    `<p class="unwritten">No contract is written for this component. What follows is the inventory record it was imported with; the contract is authored in <span class="mono">${esc(
      entry.file
    )}</span> against the schema in <span class="mono">docs/components/registry/README.md</span>.</p>`
  );
}

/**
 * The theme, resolved for a page at this depth.
 *
 * The fonts are one shared copy under build/assets/, so a page two directories
 * down has to say so; everything else in the theme is depth-independent. A
 * context with no theme — a fixture, a test — gets nothing, and the page falls
 * back to the browser's own colours rather than failing to build.
 */
function chromeFor(context, up) {
  const theme = context.theme ? themeCss(context.theme, { prefix: `${up}../` }) : "";
  return `${theme}${context.site ? CHROME_CSS : ""}`;
}

/**
 * The shared site header and footer, at this page's depth — SPEC 0011 §3.
 * A context without site facts (a fixture, a standalone `components:view`)
 * renders neither, and the page stands alone the way it always did.
 */
function siteChrome(context, up) {
  if (!context.site) return { header: "", footer: "" };
  const prefix = `${up}../`;
  return {
    header: renderSiteHeader({
      prefix,
      active: "components",
      logo: context.logo,
      storybook: context.site.storybook,
      colors: context.site.colors,
      figmaUrl: context.site.figmaMain ?? context.site.figma?.[0]?.url ?? null,
      repoUrl: context.site.repo,
    }),
    footer: renderSiteFooter({
      generated: context.generated,
      version: context.site.version,
      repoUrl: context.site.repo,
    }),
  };
}

/**
 * The page's opening render, where the component is implemented: the thing
 * itself at every property's default, from the shipped CSS. Absent for
 * everything else — the placeholder slots below say what would render.
 */
function renderPreviewBand(entry, live) {
  if (!live) return "";
  let html;
  try {
    html = wrapTablePreview(entry, sampleHtml(entry, defaultAssignment(entry)));
  } catch {
    return "";
  }
  return band(
    "Preview",
    `<div class="preview-hero">${html}</div>
<p class="quiet">Rendered from the shipped CSS at every property's default — the same file <span class="mono">@stylos/ui/css</span> exports, on the public DOM contract. Every value row and example below renders the same way.</p>`,
    "preview"
  );
}

export function renderComponentPage(entry, context) {
  const up = "../".repeat(slugPath(entry.id).split("/").length - 1);
  const site = siteChrome(context, up);
  const live = context.preview?.byId.has(entry.id) ?? false;
  const previewCss = live ? `\n<style>${context.preview.tokensCss}${context.preview.byId.get(entry.id)}</style>` : "";
  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(entry.name)} — Stylos component</title>
<style>${chromeFor(context, up)}${CSS}</style>${previewCss}
</head>
<body>
${site.header}
<a class="back" href="${esc(`${up}index.html`)}">${site.header ? "" : context.logo}<span>← All components</span></a>
${renderHeader(entry, context)}
${renderPreviewBand(entry, live)}
${renderUnwritten(entry)}
${renderPurpose(entry)}
${renderUseWhen(entry, context)}
${renderRequirements(entry)}
${renderApi(entry, context.resolveToken, live)}
${renderSizing(entry, context.resolveToken)}
${renderMotion(entry)}
${renderLimitations(entry)}
${renderFigmaNotes(entry)}
${renderRelations(entry, context)}
${renderRecord(entry, context)}
${site.footer}
</body>
</html>
`;
}

export function renderIndex(entries, context) {
  const site = siteChrome(context, "");
  const groups = [...LEVELS, null]
    .map((level) => ({
      level,
      rows: entries.filter((entry) =>
        level === null ? !LEVELS.includes(entry.level) : entry.level === level
      ),
    }))
    .filter((group) => group.rows.length > 0);

  const written = entries.filter((entry) => derive(entry).documented).length;

  const body = groups
    .map((group) =>
      band(
        `${group.level ?? "no level"} · ${group.rows.length}`,
        `<ul class="index-list">${group.rows
          .map(
            (entry) => `<li>
<a href="${esc(pagePathFor(entry.id))}">${esc(entry.name)}</a>
<span class="role">${esc(entry.role ?? "")}</span>
<span class="blurb">${esc(entry.summary ?? "")}</span>
</li>`
          )
          .join("")}</ul>`
      )
    )
    .join("");

  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Components — Stylos</title>
<style>${chromeFor(context, "")}${CSS}</style>
</head>
<body>
${site.header}
<a class="back" href="../index.html">${site.header ? "" : context.logo}<span>← Home</span></a>
<header class="masthead">
<h1>Components</h1>
<p class="summary">${entries.length} entries, ${written} of them with a contract written.</p>
<div class="badges"><span class="caps">generated ${esc(context.generated)}</span><span class="sep">·</span><span class="mono">npm run build</span></div>
<p class="family">The filterable index over the same data — relations, Figma links and the Airtable history — is <a href="../registry.html">the registry</a>.</p>
</header>
${body}
${site.footer}
</body>
</html>
`;
}

/** What every page needs about the rest of the registry: who exists, who is kin. */
export function pageContext(
  entries,
  {
    generated = new Date().toISOString().slice(0, 10),
    resolveToken = () => undefined,
    theme = null,
    logo = "",
    site = null,
    preview = null,
  } = {}
) {
  const family = new Map();
  for (const entry of entries) {
    if (!entry.family) continue;
    if (!family.has(entry.family)) family.set(entry.family, []);
    family.get(entry.family).push(entry.id);
  }
  return {
    known: new Set(entries.map((entry) => entry.id)),
    family,
    generated,
    resolveToken,
    theme,
    logo,
    site,
    preview,
    importDate: "2026-08-20",
  };
}

export function buildPages(entries, options = {}) {
  const context = pageContext(entries, options);
  const pages = new Map([["index.html", renderIndex(entries, context)]]);
  for (const entry of entries) {
    if (!entry.id) continue;
    pages.set(pagePathFor(entry.id), renderComponentPage(entry, context));
  }
  return pages;
}

/** The wordmark, inlined so it takes `--brand` and turns over with the theme. */
export function readLogo(root) {
  try {
    return readFileSync(path.join(root, "assets/logo.svg"), "utf8")
      .trim()
      .replace(/^<\?xml[^>]*>\s*/, "")
      .replace("<svg ", '<svg class="logo" ');
  } catch {
    // The wordmark is decoration. A build without it is a build without it.
    return "";
  }
}

const isMain = process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1]);

if (isMain) {
  const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
  const entries = loadRegistry(root);
  const theme = loadTheme(root);
  if (theme.missing.length > 0) {
    console.warn(`theme: ${theme.missing.length} token(s) did not resolve: ${theme.missing.join(", ")}`);
  }
  const pages = buildPages(entries, {
    resolveToken: createTokenResolver(root),
    theme,
    logo: readLogo(root),
    preview: buildPreviewAssets(root, entries),
  });

  const out = path.join(root, "build/components");
  for (const [relative, html] of pages) {
    const file = path.join(out, relative);
    mkdirSync(path.dirname(file), { recursive: true });
    writeFileSync(file, html);
  }

  console.log(`${pages.size - 1} components → ${path.relative(root, out)}/`);
}
