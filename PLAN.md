# Stylos — Execution plan

How the project gets from `0.1.0` to a version an agent can build a real product screen from, which release marks each step, and what each release puts in a consumer's hands.

**This plan carries sequence, gates and estimates — not status.** What is done is answered by the repository and by git, never by a checkbox here. A plan that also tracks state has to be edited every time work lands, and then it rots between edits like any document that copies facts living elsewhere. This one changes when the *order* or the *destination* changes, which is rare and worth noticing.

Not normative. Rules live in [`ARCHITECTURE.md`](ARCHITECTURE.md) and [`docs/foundations/`](docs/foundations/README.md); they win on any conflict. Things to be built are sequenced here, in §4 and §9; the `docs/specs/` work orders were retired on 2026-09-10 and nothing replaces them (`ARCHITECTURE.md` §5).

**Baseline:** pre-alpha · solo owner · 5–10 h/week · `0.1.0` cut 2026-09-05

---

## 1. The release ladder

**Amended 2026-10-17 — owner-directed early release.** Ship `0.2.0` with the
current implementation, move every unfinished acceptance check to `0.3.0`, and
shift the former `0.3.0` proof/consumer stage to `0.4.0` (its follow-up `0.3.1`
becomes `0.4.1`). Completed measurements remain evidence with their original
scope/date; deferred checks are not recorded as passed. The twelve urgent
contracts were retained as `draft` at this release. This explicit decision
replaces the earlier Stage 5 release gate and authorizes the agent to merge and release through GitHub.

**Component review, 2026-10-24:** the owner approved Accordion and Accordion
Header as ready after reviewing their code and Figma representation. Ten urgent
contracts remain draft and will be reviewed individually. This promotion does
not close the deferred 0.3.0 acceptance.

**Component review, 2026-10-25:** Alert Inline, Alert Popup, Alert Popup Timer,
Progress Bar and Input Search are also approved as ready. Input Search follows
the reviewed Input Text geometry and adds its permanent Search mark and native
clear action. Text Area was finalized on 2026-10-26 after its owner-directed
Figma, typography, native-field and DOM review. Switcher, Switcher Item and
Switcher Item Icon, added by owner decision, were approved as ready on
2026-10-26 after their Figma, DOM, focus and motion review. Tabs Horizontal,
Tab Item and Tab Item Icon were aligned with the finished Figma set and
approved as ready the same day, so every urgent starting-set contract is
ready. Evidence and outstanding
release checks are recorded in
[deferred acceptance](packages/ui/verification/0.3.0.md).

**Acceptance closed, 2026-11-03:** `0.3.0` is cut with the evidence and known
limitations recorded in [the hand-off](packages/ui/verification/0.3.0.md#closure)
— light-theme status-colour contrast and Switcher reflow at 320 px among them —
by owner decision; neither is recorded as passed.

The release ladder now separates early integration, acceptance and product proof.

| Tag | The decision it makes | Cut at |
| --- | --- | --- |
| `0.2.0` | the current starting set is available for early product integration, with explicit acceptance debt | S5 implementation |
| `0.3.0` | the expanded starting set completes all deferred component acceptance | S5 acceptance |
| `0.4.0` | the system is proved — a dense screen is built from Stylos by an agent, not by its author | end of S6 |

`0.1.0` made the first of these decisions — the contracts for the core set are fixed and the Figma library implements them — and was cut on 2026-09-05. Its gate is SPEC 0006 and its notes are in `CHANGELOG.md`; neither is restated here.

All four fall inside the `0.1` milestone, whose checklist is §4.1. The versioning rules are [`ARCHITECTURE.md`](ARCHITECTURE.md) §9.

### `0.2.0`

Release the current implementation with its provisional APIs and documented
limits. Root, UI and workshop versions agree at `0.2.0`; the changelog names
breaking changes, draft contracts and deferred acceptance. Merge through GitHub
with passing CI, including unit/contract checks, token integrity, CSS lint,
Svelte checking, package/workshop builds and packaged SSR. These engineering
checks remain in force; they do not substitute for the acceptance below.

No new distribution channel is introduced: the package stays private. The last
recorded Figma marker remained `0.1.0` (retired 2026-11-03, §`0.3.0`); synchronization/publication verification
and a fresh real export move to `0.3.0`. `tokens:check` warns for this exact
`0.2.0`/`0.1.0` pair; any other mismatch still fails, and strict mode rejects the
warning. Never fabricate or hand-edit an export to make a release pass.

### `0.3.0`

Complete every outstanding Stage 5 check against the expanded 51-entry core,
including the draft additions. The complete hand-off is
[0.3.0 acceptance](packages/ui/verification/0.3.0.md). Retain these original gates:

| # | Requirement | Verified by |
| --- | --- | --- |
| 1 | `@stylos/ui` builds and renders every documented variant of the core set | the workshop build, `ui:verify` and the browser evidence checked by `ui:verify:results` |
| 2 | Every component's props are exactly its entry's `api`, with the [documented name conversion](packages/ui/README.md#name-conversion) | the compiler, against generated `props.ts`; `ui:verify` checks generation freshness |
| 3 | No value outside `tokens.css` — no hex, no raw `px` | Stylelint |
| 4 | The component CSS is consumable without Svelte | `ui:verify` checks export resolution; browser acceptance checks the CSS-only core page |

In addition, resolve the 18 incomplete axe checks; evaluate Linux Chrome + Orca;
finish visual, contrast, focus, zoom/reflow, reduced-motion and composition
review; fix and repeat failing cases; publish the Figma library with the release
notes. Record exact scope, versions and remaining limitations.

*Amended 2026-11-03 — owner decision:* the Figma version marker (`meta/version`)
is retired, so `0.3.0` neither re-imports it nor checks it; `tokens:check` no
longer compares a Figma record with `package.json` (`figma/README.md`).
No component or full-product accessibility claim follows merely from a tag.

### `0.4.0`

| # | Requirement | Verified by |
| --- | --- | --- |
| 1 | One dense, real product screen exists twice — in Figma and in code — built entirely from Stylos, with no local overrides in either | the screen |
| 2 | **The code half is built by an agent from the published artifacts alone, without access to this repository** | the transcript, and the screen |
| 3 | It contains no hardcoded colour, size or spacing | the lint rule |

**Requirement 2 is the gate this plan is now written around.** It is the only test that exercises the whole chain at once — tokens consumable, contracts complete enough to configure a component from, the artifacts self-sufficient — and it is the only way to find out whether the missing knowledge is in the artifacts or in the author's head. Built by hand, the screen always looks fine.

It replaces the earlier phrasing, which assumed a person doing the building. The bar did not move; who holds the tools did, because the stated consumer on this horizon is the owner and the coding agents he runs (ADR 0002, *Constraints already set*).

**Not required for these releases:** a native icon set, mobile support, client-brand themes beyond the contract, a public documentation site, a licence, a distribution channel, or coverage of the entire registry.

---

## 2. What each release puts in a consumer's hands

Everything below is generated from `tokens/` and the registry, or authored once. **A row leaves this table and joins [`ARCHITECTURE.md`](ARCHITECTURE.md) §3 the moment the thing exists** — that document describes what is, this one what is not yet, and neither carries the other's rows.

| Artifact | Built by | Lands in | Committed | Consumer | Release |
| --- | --- | --- | --- | --- | --- |
| `registry.json` — the contracts machine-readable, with the unimplemented marked as such | a generator in `tools/` | `packages/ui/dist/` | no | an agent choosing a component | `0.4.0` |
| The consumer skill — how to build a screen on Stylos | authored once | `packages/ui/skill/` | yes | an agent in any tool | `0.4.0` |
| The Stylelint config | authored once | `packages/ui/` | yes | the consumer's own lint run | `0.4.0` |
| The design-system bundle — one preview per component, `@dsCard` markers | a generator in `tools/` | `packages/ui/dist/design-system/` | no | Claude Design | `0.4.0` |
| Code Connect files | a generator in `tools/`, from `api` and `figma.node_id` | `figma/code-connect/` | yes | Figma MCP | alpha |

`tokens.css` and `tokens.json` are absent from this table because they exist — they are `ARCHITECTURE.md` §3 rows already.

**Three properties hold across every row, and they are what makes the set coherent rather than seven separate outputs:**

1. **One markup.** The Svelte wrapper adds nothing to the DOM beyond the class and the data attributes the CSS reads, so a preview, a Claude Design artboard and the rendered component are the same HTML. A design lifts into code without being redrawn.
2. **Authored once.** Per component, three files are written by hand — `<name>.css`, `<Name>.svelte`, and a behaviour when it needs one. Everything else in the table is a projection, so adding a component does not add a surface to keep in sync.
3. **Only the implemented is exported.** `registry.json` marks the rest as not existing. Without that an agent reads a name it cannot build and invents an API for it, which is the single way to lose everything the contracts buy.

**The distribution channel is not decided here.** Whether the package reaches a consumer by public npm, a private registry, a git dependency or a tarball depends on the licence, which is an alpha question (§6). The package stays `private` and is consumed as a git dependency until then; nothing above changes when the channel does.

---

## 3. Operating principles

1. **Contract before its component.** A component's `api` is corrected to describe the web component in the same session its `.svelte` is written — per component, never as a sweep (ADR 0002, SPEC 0009 §5).
2. **Every open question is time-boxed to one session.** Solo projects stall on decisions, not on work. If a question cannot be reasoned to a conclusion in one sitting, the conclusion is "adopt what the system already does, write it down as provisional, move on."
3. **A stage is not finished until its gate passes.** Gates are mechanical where possible — a command exits 0 — rather than a judgement call.
4. **Gate changes require an explicit owner decision, recorded in place.** The 2026-10-17 exception splits early integration (`0.2.0`) from acceptance (`0.3.0`); it does not mark an unfinished check complete. Otherwise cut breadth before a gate.
5. **Generated output is never authored.** A file a generator can write is a file nobody edits.

---

## 4. Stages

### 4.1 The core set

The `0.1` milestone's checklist, and the membership record for every entry the waves cover. It is read by `tools/lib/plan.mjs` on every build, never copied ([`ARCHITECTURE.md`](ARCHITECTURE.md) §8), which is why it stays here now that the work behind it is done: nothing else records which entries belong to `0.1`, and an entry named by neither this table nor §9 is reported by `npm run validate:registry`.

| # | Wave | Entries | Ends with | Est. |
| --- | --- | --- | --- | ---: |
| 1 | Primitives and selection controls | Badge, Label, Loader, Indicator Status, Indicator Special, Button Inner, Link, Checkbox Input / Label / Text, Radio Input / Label / Text | a form column that renders from the library alone | 1 wk |
| 2 | The remaining small elements | Icon, Tag, Toggle Input / Label / Text | a filter row | 1 wk |
| 3 | The table | Table Cell Heading, Table Cell Text, Table Row Head, Table Row Body | a dense table carrying real data | 1–2 wk |
| 4 | Input | Input Text, Select, Dropdown Item Default / Parent / Checkbox / Toggle, Dropdown | a toolbar and filters above that table | 1 wk |
| 5 | The Button family | Button, Button Icon | every action on the screen | 2 wk |
| 6 | The shell | Modal, Drawer, Tooltip | the Stage 6 proof screen, composed | 1 wk |
| 7 | Urgent product dependencies | Accordion, Accordion Header, Alert Inline, Alert Popup, Alert Popup Timer, Input Search, Progress Bar, Switcher, Switcher Item, Switcher Item Icon, Tabs Horizontal, Tab Item, Tab Item Icon, Text Area, Divider, Mark, Uploader | the first product consumes provisional library components rather than inventing replacements | immediate |

*Amended 2026-10-17 — urgent starting-set expansion, explicitly requested by the owner.*
Wave 7 is the immediate implementation priority, ahead of finishing Stage 5
acceptance. Its nine product components and their compositional dependencies move
into the starting set from alpha/beta. Write their web contracts first, retain
`status: draft`, and implement the current Figma designs without waiting for
contract confirmation. An implementation or a successful build does not promote
these contracts to `ready`. They are available for early product integration;
their provisional API and design may change during subsequent review. This avoids
the product inventing a separate component that must later be replaced.
Existing core acceptance and manual Chrome/Orca evaluation remain required for
`0.3.0`, under the later same-day release amendment in §1; adding draft
components does not certify accessibility.
Alert's inventory entry is split into Inline, Popup and Popup Timer; Progress is
renamed Progress Bar to match the selected Figma component. Accordion Header,
Switcher Item and Tab Item accompany their parent components.

*Amended 2026-10-26 — owner decision during the Switcher review.* Figma's
separate icon-only set becomes its own draft entry, **Switcher Item Icon**,
mirroring Button and Button Icon rather than a mode of Switcher Item. It joins
wave 7 as a third Switcher dependency, so the expanded core has 47 entries.

*Amended 2026-10-26 — owner decisions during the Tabs review.* Figma's
icon-only tab set becomes its own draft entry, **Tab Item Icon**, as with
Switcher; the expanded core has 48 entries. Tabs Horizontal measures its row
and moves tabs that do not fit into a Dropdown menu, keeping the selected tab
in the row; its default size becomes Medium.

*Amended 2026-12-13 — owner decisions for issue #99.* **Divider** joins wave 7
as a draft entry: Design Ops Studio draws its own line between list rows, which
is the case this wave exists to prevent. The line is `border/secondary` at
`border/width/normal`, as every divider inside Stylos components; it has
horizontal and vertical orientations and no inset. The expanded core has 49
entries.

*Amended 2026-12-13 — owner decisions after issue #101.* **Mark** joins wave 7
as a draft primitive: a product's own shape, such as a service's logo, in any
icon slot, without entering the icon set (FND-ICONS-15). It is code only; in
Figma a product swaps its own component into the slot. The expanded core has
50 entries.

*Amended 2026-12-13 — owner decisions for issue #104.* **Uploader** joins wave
7 as a draft widget: Design Ops Studio draws its own drop zone. It is the zone
only, without a file list; `has button` switches between a link inside the line
and a Button under it, as in Figma; the component checks files against
`accept`, `max size` and `max count` and shows its own error. Its older Figma
set was redrawn on current tokens in the same change. The expanded core has 51
entries.

*Amended 2026-09-07:* **Tooltip was built out of order**, ahead of the seven elements still open in wave 1 and the rest of wave 2 — the owner chose it explicitly. The table is a sequence rather than a gate, and nothing in it depends on the order being kept: the waves are grouped by what a screen needs next, not by what compiles after what. Wave 6's other two entries, Modal and Drawer, are untouched.

*Amended 2026-10-09:* the owner selected **Button Base** as the next implementation: five sizes, five tones and native interaction states. It is built ahead of the remaining wave-1 work. The owner then selected **Button Outline and Button Ghost** with the same native API and local-state Motion. The remaining Button treatments stay in wave 5.

*Amended 2026-10-10:* the owner selected the complete **Radio Input / Label / Text** family after the three text-button treatments. It retains the wave-1 native-selection boundary and the single-Default workshop convention.

*Amended 2026-10-10:* the owner selected **Toggle Input / Label / Text** next, from wave 2. The web API is binary false/true; mixed remains in Figma. The family retains one Default playground per component.

The waves also order the package's work in §4.2. The urgent wave-7 amendment
above takes priority over finishing acceptance of the original six waves.

*Amended 2026-10-10:* the owner returned to **Link** before the remaining wave-1 components. It uses native navigation and the Default plus Icons playground workshop convention.

*Amended 2026-10-10:* the owner selected **Button Inner** after Link, completing the remaining local-action trigger in wave 1. It retains one scalable footprint and Default followed by Icons playground.

*Amended 2026-10-10:* the owner selected **Tag Fill / Outline** next from wave 2. They remain non-interactive classification labels, with five sizes, five tones, two text cases and Default followed by Icons playground.

*Amended 2026-10-10:* the owner selected **Input Text** from wave 4 before the
remaining Tag treatments. It uses a full-field native input, decorative icons
and suffix, five sizes, validation and distinct read-only/disabled modes. The
workshop retains Default followed by Icons playground. Tag Interactive waits
for approved designs.

*Amended 2026-10-10:* the owner supplied **Tag Interactive Fill / Outline**
designs in Figma, unblocking their implementation ahead of the beta queue. They
reuse Tag geometry with native button activation, browser-derived pointer and
keyboard states, disabled mode and Default followed by Icons playground.

*Amended 2026-10-10:* the owner approved a single frontend API for visual
treatments: **Button** (base/outline/ghost), **Tag** (fill/outline) and **Tag
Interactive** (fill/outline). The registry maps each treatment to its separate
Figma set. Label/Text forms of Checkbox, Radio and Toggle retain their distinct
single-line and multiline layouts, composing the same Input.

*Amended 2026-10-10:* the owner selected **Button Icon** next, with base/outline/ghost variants in one frontend contract. It reuses Button treatment CSS and local-state Motion while preserving its square target and centred Element-run icon.

*Amended 2026-10-11:* the owner selected native scrollbar CSS with accepted browser differences to complete Dropdown overflow styling. The Figma small/absolute treatment is connected through shared CSS; a custom ScrollArea is outside this slice.

*Amended 2026-10-11:* the owner selected **Select** after Dropdown control rows. The single-value field composes Dropdown and its Default options, reusing field geometry, focus effects and selection behaviour. Search, Multiselect and Select Cascade remain later slices.

*Amended 2026-10-12:* the owner selected **Dropdown Item Parent and nested navigation** next. The first composition changes levels within one popup and reuses the existing Back band; leaves choose a value. This does not implement Select Cascade or a side-opening action menu.

*Amended 2026-10-12:* the owner selected **the table** before Modal. Table Cell Heading/Text and Table Row Head/Body implement the wave-3 core, with native table structure and a compact sorting/filtering composition. Other cell types, selection, column resizing and pagination remain later slices.

*Amended 2026-10-12:* the owner selected **Modal and Drawer together** after the table. Shared frame geometry, existing actions, native window interaction and owner-aware anchored children form one implementation slice. Drawer follows approved level 5 despite the current elevation-6 Figma effect.

### 4.2 Stage 5 — `@stylos/ui`

The work order is SPEC 0009; the stack and the layering are ADR 0002. What assembles into what:

```
tokens/*.yaml ─────────────tokens:css───────▶ packages/ui/dist/tokens.css
                                              packages/ui/dist/tokens.json

registry/*.yaml ──┬──build-ui-types────────▶ packages/ui/src/components/<name>/props.ts
                  └──build-ui-stories──────▶ apps/workshop/  (one Default playground with Controls)

authored ─────────── packages/ui/src/components/<name>/<name>.css
                     packages/ui/src/components/<name>/<Name>.svelte
                     packages/ui/src/behaviors/<pattern>.ts
                                    │
                                    └───svelte-package───▶ packages/ui/dist/package/
```

`ui:generate` generates component types, stories, independent CSS, fonts and text styles after `tokens:css`; `ui:build` runs the package build with generation as its `prebuild`. Everything under `dist/` is gitignored and rebuilt.

**Amended 2026-10-12:** group the workshop by Figma pages as the component library grows, while retaining existing story URLs and the Default/Icons playground order.

**Amended 2026-10-09:** at the owner’s request, the workshop presents one Default playground per component, with every variant value available through registry-derived Controls. Separate pages for individual property values are removed; authored examples remain for distinct uses, including Button Base’s Icons playground after Default. Static documentation previews continue to render independently from the registry and component CSS.

**Amended 2026-10-09:** the owner requested content typography as a basic consumer capability. The independent `prose.css` export now applies complete recorded body and heading text styles to HTML, including Markdown output, with all five body sizes and a medium default. It also implements the approved document-spacing contract under FND-TYPOGRAPHY-11, FND-TYPOGRAPHY-12 and FND-TYPOGRAPHY-13. `Foundations/Typography` in the workshop demonstrates text styles, headings and paragraphs, with checks of rendered spacing; the [package guide](packages/ui/README.md#content-typography) records integration. This foundation is delivered alongside Stage 5 without adding a component-registry contract or changing the component waves.

Work:

- Implement in the slice order of SPEC 0009 §7 — Badge, Checkbox Input, Tooltip, Modal/Drawer, Dropdown, Select, the table, Button ×6. The first two are the pace test: after them the estimate below meets a real line of the package for the first time.
- Correct each component's `api` as its contract is opened, per §3.1.
- Add the independent CSS export to `packages/ui/package.json` — per component plus an aggregate, so a preview links one file and an application pulls only what it uses.
- Run Stylelint, type checking, package/workshop builds and registry-derived packaged SSR acceptance in CI. Use the separate browser harness for rendering, variant-attribute assertions and axe on configured Default compositions; perform real keyboard checks in representative compositions.
- Assess keyboard, focus and assistive-technology behaviour using the selected initial Linux Chrome + Orca matrix. Record tested versions, results and consumer obligations in the [package guide](packages/ui/README.md#accessibility-implementation-and-verification); automated checks alone do not establish conformance.

**Amended 2026-10-14 — Stage 5 verification approach:** replace the earlier
Vitest browser/Playwright runner and every-story axe proposal with packaged SSR
in CI and an explicit browser-harness run outside CI. The browser run covers
the registry variant product, including open windows and active sorted headings,
and asserts forwarded attributes. axe covers configured Default compositions,
not every variant or authored story, and waits for surface motion to finish.
Real browser keyboard checks and the owner's selected Chrome + Orca evaluation
remain separate recorded evidence. This amendment states the implemented scope;
it does not claim that the earlier proposed coverage has been delivered.

**Gate (amended 2026-10-17):** implementation ships as `0.2.0`; the original
acceptance and all unfinished checks gate `0.3.0` in §1. See the
[acceptance hand-off](packages/ui/verification/0.3.0.md).
**Estimate:** 10–12 weeks.

**Amended 2026-10-10:** the owner selected Dropdown next and chose single-value selection first. Deliver the panel, Dropdown Item Default and external-trigger selection behaviour. Search, nested navigation and action menus remain later slices. Checkbox/Toggle rows and their native-control popup were added on 2026-10-11; staged Apply/Cancel remains a later owner slice. Optional bands retain the Figma layout and accept owner-supplied content; they are outside the current selection adapter.

### 4.3 Stage 6 — the proof, and the consumer surface

Assess the proof interface against FND-ACCESSIBILITY-01 across its complete user processes, including content and composition. Reuse component evidence from Stage 5 and add automated checks and human evaluation of the full interface; record scope, environments and remaining findings.

**Why:** the `0.4.0` gate itself. Nothing before this has been validated by anything but its own tests.

The two generators this stage adds:

```
registry/*.yaml ──build-registry-json──▶ packages/ui/dist/registry.json
registry/*.yaml + <name>.css ──build-previews──▶ packages/ui/dist/design-system/<name>/index.html
                                                 (first line: <!-- @dsCard group="…" -->)
```

Work:

- Build the two generators, and author the consumer skill — what exists, how to derive a contract's address from a component name, what is forbidden, which commands verify the result.
- Build one dense screen — table view with filters, side panel, modal — in Figma from the library.
- **Hand an agent the published artifacts and nothing else, and have it build the same screen.** Log every question it could not answer from them. Those are the gaps, and they outrank any remaining open question as `0.4.1` input.
- Sync the design-system bundle into a Claude Design project, one component at a time as previews land.
- Tag `0.4.0`; write release notes against the `0.4.0` gate.

The card group in a preview is the entry's `level` or `role` — both are filled on every registry entry, so nothing new is authored to group them.

A preview is static: a Zag machine does not run in it, so an open menu or a visible focus ring renders from forced data attributes. That is a requirement on the generator, and it is why the pattern components' previews cost more than the primitives'.

**Gate:** the `0.4.0` table in §1.
**Estimate:** 5 weeks.

---

### 4.4 Base colour authoring

**Moved out, 2026-12-14.** Colors, its server, its Figma plugin and its
deployment live in [`arturtrifonov/colors`](https://github.com/arturtrifonov/colors);
the paths below under `apps/colors`, `apps/colors-server`, `apps/figma-tokens`
and `deploy/colors` are paths there. Steps 3–6 of the work order are built
there. This section keeps the decisions and the order, as the record they were
taken in; what stays here is in `ARCHITECTURE.md` §2.1.

**Owner direction, 2026-10-23:** integrate Huetone for editing Stylos's base
tokens first; consumer theme generation is a separate later scenario. The
independent editor starts with canonical light/dark ramps, graph editing,
semantic/special impact previews, persistent browser drafts and changes-file
export/import with source checks. Review now validates the complete proposed CSS
build and can write a standalone preview package with role impact data. Its built surface is documented in
[`apps/colors/README.md`](apps/colors/README.md).

**Follow-up 2026-11-04:** at the owner's direction Colors moved from React to
Svelte on `@stylos/ui`, and semantic roles and the special scale became editable
per theme, not only displayed. Both travel in the draft, the Figma transfer and
server saves, and are checked by `colors:review`. Whether Colors should write
`tokens/` directly remains an open owner decision.

**Follow-up 2026-10-23:** the owner requested a dedicated Figma plugin. The
color transfer now lives in `apps/figma-tokens`: explicit collection/mode mapping,
review, in-place application with conflict checks and rollback, and palette draft
export back to Colors. Figma remains the authoring implementation; repository
records still use the existing export/import path. The first account-library
build and read-only Styles planner check passed; interactive Apply/Undo in the
Figma panel remains manual acceptance.

**Hosting follow-up 2026-10-23:** the owner requested a separate editor service
on the existing Hetzner host. Colors is live at `colors.arturtrifonov.com` behind
Caddy in its own Docker service. The plugin now loads published canonical
colors automatically from the same host, with a manual reload and mandatory
review before applying. Browser draft storage remains local. A subsequent owner
instruction added private working-copy saves and explicit publication through
the existing Pocket ID service, restricted to the owner's account. The Node API
and UI now implement these; signed OIDC integration tests passed and the live
guest/API boundary and Pocket ID redirect were checked. Completing passkey login
and authenticated UI acceptance requires the owner. Reverse exchange remains a
file workflow; experimental drafts are not promoted automatically.

Next, complete that interactive acceptance, then add semantic-binding and
special-scale editing and broader token types to the plugin. Hue and step
additions are already part of the browser draft; consumer-specific themes follow
base authoring. No new release gate or automatic library publication is added.

#### Standalone Colors — owner decision, 2026-11-25

**Decided by the owner in an implementation session (`CLAUDE.md`, amendment of
2026-09-06), stated here before anything is built on it.** Colors becomes a
standalone colour-system editor. Stylos is one project in it, not the shape of
the tool. Nothing below is built yet; the built surface is still the one the
follow-ups above describe.

Today Stylos is wired through every layer of the editor: the snapshot comes from
`tokens/` through the canonical loader and is fingerprinted by its YAML files;
the model fixes two themes, `hue/step` paths with steps 25–975, a `mono` group
and the special scale; role grouping and previews name Stylos roles; the draft
and transfer formats are `stylos-*` and reject any other source; the server keeps
one Stylos record. The Huetone colour engine, graphs, projections, history and
contrast are already independent.

The decisions:

1. **Colors owns its data.** A project's palette, roles and coordinates live in
   Colors and leave it by export. Figma is not the source of truth and is not
   synchronised with; it is one export target and one import source. For Stylos
   the repository path is unchanged: `tokens/` still comes from Figma through
   `tokens:import`, which keeps inferring nothing.
2. **Structure is inferred on import, not configured by hand.** A project is
   created from what already exists. The first source is Figma's native variable
   export (DTCG documents, one per collection and mode); other DTCG producers and
   CSS custom properties may follow. The import infers collections from shared
   path sets, palette from literal values and roles from aliases, themes from
   modes or from parallel single-mode collections, hue groups and ordered steps
   from paths, loose colours that are not ramps, role hierarchy and states from
   path segments, preview kind from Figma scopes, and opacity. The person sees
   what was recognised and corrects only the exceptions. LCH coordinates are
   derived from the imported HEX and then kept by the project. Per-hue role
   families such as the special scale are a later inference.
3. **The model is general.** Any number of themes, any path depth, roles with
   alpha, coordinates, and optional project rules. Stylos's special scale and its
   `FND-COLOR-*` checks become rules of the Stylos project, not of the tool.
4. **Projects.** One editor keeps several colour systems. A project is a full
   document with its own revisions, not a diff against a source. It is created by
   import, from a project file, empty, or as a duplicate. The current Stylos
   working and published records migrate into the first project; the public
   `stylos-colors.figma.json` keeps serving it, and each project gets its own
   published address for the plugin.
5. **Storage is a pluggable layer, and the hosted server is the owner's only.**
   The editor reaches projects through one interface — list, open, save against
   a revision, publish, history — and never through hard-coded endpoints. Built
   first: the browser (IndexedDB, with file exchange), which is how anyone else
   uses the tool, and the owner's server behind the existing owner-only Pocket ID
   sign-in. There are no accounts or shared projects for other people. The
   server's API is the documented storage protocol, so others can bring their
   own host. Later, on demand: the server as a self-hostable image with its own
   OIDC settings, connecting a remote host from the hosted editor by URL and
   token, a local folder through the File System Access API, and a GitHub
   repository by personal token.

Work order, at the 2026-11-25 estimate of 22–34 focused days — five to seven
weeks, with the inference spike on top:

| Step | Scope | Estimate |
| --- | --- | ---: |
| 1 | General project model; `model.mjs` and the editor state rewritten; Stylos through an adapter so nothing regresses | 4–6 days |
| 2 | Storage interface, browser projects, server projects with per-project history and published address, Stylos migration | 4–6 days |
| 3 | DTCG and Figma-export reader, reusing the repository's DTCG parsing | 2–3 days |
| 4 | Structure inference and the "what was recognised" review | 4–6 days |
| 5 | Interface without Stylos roles: N themes, role tree, previews by scope; project list and switching | 5–8 days |
| 6 | General export; Stylos rules as project rules; plugin chooses a project | 3–5 days |

Inference is the main risk, so a spike runs alongside step 1: the reader and a
recognition report against a corpus of real exports — Stylos plus two or three
public systems with different layouts — before the editor is rebuilt.

**Spike built, 2026-11-25.** `apps/colors/src/import/` reads Figma's native
export and plain DTCG and recognises collections, palette, themes, ramps, roles,
states, preview kinds and per-hue role families; `npm run colors:import-report`
prints what it found. The corpus is Stylos — the real token set, written by
Colors' own native export rather than exported from Figma — and three synthetic
systems laid out the common ways: shared single-mode primitives, tonal 0–100
palettes, and twelve-step scales with alpha variants. On Stylos it finds the
parallel `palette.light`/`palette.dark` collections and, unprompted, the eleven
lines of the special scale with the fixed-hue disabled lines. What it means for
step 1:

- A palette may serve every theme at once, have one mode per theme, or be one
  collection per theme. The model needs all three; today it assumes the last.
- Step order is not lightness order: Stylos's dark palette and tonal palettes
  run dark to light. Steps are any numbers (1–12, 0–100, 25–975), and a ramp may
  carry extra steps, so "every hue has the same steps" becomes a warning.
- Alpha ramps and named variants of a ramp exist and need a place.
- Figma names export files after modes, so a semantic collection's name is not
  in the export: the review asks for it.
- Many roles carry `ALL_SCOPES`; preview kind then rests on names or stays
  unknown, and the review lets a person set it.
- Per-hue role families are a general pattern, not a Stylos one, so the special
  scale becomes a general project rule.

**Real export, 2026-12-14.** The owner supplied a Figma export of another
system: a product theme over a separately published palette library (parallel
`palette.light`/`palette.dark` with four extra brand ramps, and a semantic
collection exported as "Light Mode"/"Dark Mode"). The report recognised it
without changes to its logic: both palettes, 26 ramps, each theme matched to its
palette, roles that reference other roles. It added four facts, now handled and
covered by an anonymised `library-consumer` sample (the export itself stays out
of the repository):

- Roles may reference other roles in plain DTCG syntax (`{ui.background.editor}`)
  inside a Figma export, with no alias extension.
- Real exports use the undocumented scope `STROKE`, and text roles are commonly
  scoped to `TEXT_FILL` with `SHAPE_FILL`; both now read as their kinds.
- All role paths may sit under one namespace (`ui/`), which is not an area.
- Every role carried a `$description`. The project model keeps descriptions.

A theme exported without its library names the missing collection and asks for
its export. The Stylos sample needs no separate real export: its format is the
one `tokens:import` already reads from real Stylos exports.

**Step 1, first slice — the project document, 2026-12-14.** Stated in the
implementation session before it was built (`CLAUDE.md`, amendment of
2026-09-06): the general model is a versioned document, `colors-project`
version 1, in `apps/colors/src/project.mjs`.

1. A project is a complete document: an ordered list of themes, a palette,
   roles and rules. Changes are the difference between two projects, the one
   opened and the current one; the general model has no fingerprint.
2. A palette is either themed (a value per theme) or shared by every theme (one
   value, keyed `*`). A colour holds its HEX values, alpha, LCH coordinates per
   theme and a description. Groups are ramps, with their steps in explicit order
   and any step names, or loose colours; a ramp may be an alpha ramp or a variant
   of another.
3. A role binds, per theme or `*` for all, to a palette colour, another role or
   its own value, and carries opacity per theme, a preview kind and a
   description.
4. A `hue-family` rule is the general form of the special scale: lines with
   `{hue}`, a target per theme, excluded groups. Its roles are derived, never
   stored.
5. Only broken references and malformed values are errors; ramps with different
   steps are a warning.

Stylos reads in through `stylos-project.mjs`, which also writes the
`stylos-color-changes` draft back, so the server, `colors:review` and the plugin
keep their formats until step 2; Stylos's own invariants (two themes, every
source token kept, FND-COLOR-08) stay checked there. Every Stylos role resolves
to the same colour, opacity and step through both models.

**Step 1, second slice — the editor on the project, 2026-12-14.** The editor's
state and history hold the project; every edit is a project edit
(`session.mjs` keeps a change moved back to its base form from counting as a
change), and the components read the project rather than the snapshot. Stylos's
draft format is read and written only at the edges — browser storage, draft
files, the server and the Figma transfers — and every state is checked as a
Stylos draft before it enters history. Behaviour is unchanged; the interface
still shows two themes.

**Step 1, third slice — any number of themes, 2026-12-14. Step 1 is built.** An
editing session takes its project from a source (`source.mjs`): Stylos keeps its
draft format, server workspace and Figma export; any other `colors-project` file
opened with Open JSON becomes its own session, kept in the browser beside the
project it was opened as, saved as the whole project, and closed with Back to
Stylos. The theme switcher, role inspector, hue-family table and changes view
follow the project's themes; a shared palette is edited once for all of them; a
role that follows another role or keeps its own value says so. The Changes view
reads the difference between projects. Projects beyond one in the browser are
step 2.

**Step 2, first slice — the storage layer and browser projects, 2026-12-14.**
Stated in the implementation session before it was built (`CLAUDE.md`, amendment
of 2026-09-06):

1. Step 2 lands in two slices: this one, the storage interface and projects in
   the browser; the next, server projects with per-project history and published
   address, and the move of the Stylos records into them.
2. A kept project has a saved revision and a draft. The draft is kept on every
   edit; Save records it as a new revision against the one it was opened at, and
   the Changes view reads the difference from the last revision. The browser
   keeps a project's last 50 revisions.
3. The browser's projects live in IndexedDB. Where it is unavailable, projects
   last until the page closes and the editor says so. The single project the
   step 1 editor kept moves in on startup, with its unsaved edits as its draft.
4. Stylos stays a built-in entry of the project list, with its own draft,
   server workspace and Figma export. Duplicate copies what is open — Stylos
   included — as a new, general project.
5. The interface is the least that lets several projects be kept: a project
   list, Save, Download, Duplicate and Delete. The project list proper, an empty
   new project and revision browsing are step 5.

The interface is `ProjectStore` in `apps/colors/src/storage.mjs` — list, open,
create, keep a draft, save against a revision, history, a revision, remove — and
the editor reaches kept projects only through it.

**Step 2, second slice — server projects, 2026-12-14. Step 2 is built.** Stated
in the implementation session before it was built (`CLAUDE.md`, amendment of
2026-09-06):

1. A server project is what a browser project is — a saved revision and a draft
   — and the draft is kept on the server too, so it follows the owner to any
   device. The server keeps every revision. Data lives in
   `data/projects/<id>/`: `project.json`, `history/` and `published.json`.
2. Each project has its own public address, `/projects/<id>.json`, which
   serves its published revision to anyone. Only a saved revision is published.
3. The single-instance Stylos records move into the project `stylos` the first
   time it is read; `working.json` and `published.json` stay in place as a
   backup. `/api/stylos` and `/stylos-colors.figma.json` keep their formats and
   read that project, every save of which is checked as a Stylos draft. A
   working copy made against older tokens, moved in or saved here, is still
   served as saved with its revision, so the editor shows it for review and a
   save replaces it; it is not published until then. A publication made
   against older tokens is not moved, and the published transfer answers that
   it needs review, as it did before.
4. The Stylos project cannot be deleted, and it is not in the client's list of
   server projects: the built-in Stylos entry and its server workspace are it.
5. Signed in, the client lists server projects beside the browser's, marked
   `· server`, with Save and Publish; Copy to server keeps a browser project on
   the server with its revision and draft.

The server's project routes are its storage protocol, documented in
`apps/colors-server/README.md`; `apps/colors/src/server-store.mjs` is the same
`ProjectStore` over them.

**Its own repository, after step 2 — owner decision, 2026-11-25.** Colors
leaves this repository once steps 1 and 2 are merged: by then the general model
and the storage layer have cut its ties to `tools/`, and until then the Stylos
checks guard the Stylos project against regressions. The move takes `apps/colors`,
`apps/colors-server`, `deploy/colors`, the Figma plugin `apps/figma-tokens` and
the Colors and plugin tooling and tests (`figma:tokens:check`,
`figma-tokens.test.mjs`, `preview-figma-tokens.mjs`), and drops `colors:build`
and the plugin check from this repository's CI and `build/colors/` from the site.
The plugin goes with Colors because it reads Colors' transfer format and
published address, its tests import the Colors model, and step 6 changes it;
it is then Colors' plugin, not a Stylos token tool.
Steps 3–6 are built there. Before the move, settle how Colors consumes
`@stylos/ui`, which is private and unpublished: a published package (for
instance GitHub Packages), a git dependency, or a temporary copy (§6).

**How the move is made — owner decisions, 2026-12-14.** Three answer the
questions the move left open; the last two were stated in the implementation
session before they were built (`CLAUDE.md`, amendment of 2026-09-06):

1. **Colors consumes `@stylos/ui` as a git dependency.** CI builds the package
   on every master push and commits it, as a package root, to the branch
   `ui-package` (`tools/package-ui-branch.mjs`); commits there are added, never
   rewritten, so Colors pins one by its hash and updates by moving the pin.
2. **The repository is `arturtrifonov/colors`, public**, like this one, with
   the history of the paths it takes.
3. **Stylos publishes its snapshot and Colors reads it.** The snapshot stays at
   `https://stylos.arturtrifonov.com/colors/stylos.json`, built from `tokens/`
   by `tools/build-colors-data.mjs` here; it is Stylos's contract with Colors.
   Colors fetches it when it is built, so neither the editor nor its server
   depends on this site being up while they run.
4. **Stylos keeps its own reader of the `stylos-color-changes` format.**
   `colors:review` stays here and reads a Colors draft through
   `tools/lib/color-changes/`, copied from Colors with the Huetone colour math
   it needs, so this repository does not depend on Colors; the format is
   versioned, so a change to it shows in both.
5. **The move is three changes:** this repository is prepared (the package
   branch, the reader); `arturtrifonov/colors` is made from the moved paths
   and deployed from there; then the moved paths, their scripts, tests and CI
   steps, and the editor bundle under `build/colors/` leave this repository,
   which keeps building the snapshot at the same address. *Done, 2026-12-14:*
   arturtrifonov/stylos#132, arturtrifonov/colors#1, and this repository's
   removal. The Colors tests that ran on its own modules moved with it; Stylos
   keeps the tests of `colors:review` and the format.

## 5. Schedule

At 5–10 h/week, from 2026-09-06:

| Stage | Estimate | Cumulative | Cuts |
| --- | ---: | ---: | --- |
| S5 — `@stylos/ui` implementation | 10–12 wk (original estimate) | 12 wk (original estimate) | `0.2.0` |
| S5 — deferred acceptance | re-estimate after recorded findings | not yet estimated | `0.3.0` |
| S6 — proof + consumer surface | 5 wk | re-estimate after acceptance | `0.4.0` |

**The original estimate was ≈ 4 months; it is no longer a delivery date.** The separate acceptance stage must be re-estimated before a new cumulative schedule is claimed. S6 carries a week more than it did: the two generators and the skill are new, and the agent-built half of the proof screen replaces the hand-built one rather than adding to it.

**Scope levers, in the order to pull them:**

1. Implement `Button Base` alone in S5, leaving Outline and Ghost to alpha, and drop Tooltip from the proof screen. Saves ~2 weeks. Drawer, Modal and the table are named by the gate and are not available to cut.
2. Ship the design-system bundle after `0.4.0`. It serves scenario 2 and gates nothing; the tag does not wait on it.

Do **not** pull: the consumer skill or `registry.json` — requirement 2 of the `0.4.0` gate is unpassable without them — or the proof screen.

---

## 6. Open questions, and where each is answered

| Question | Where |
| --- | --- |
| Dropdown's ARIA model — menu or listbox | 2026-10-10: owner selected single-value selection first; listbox/option via Zag Select. Action menus remain a separate later slice. |
| `disabled` contrast against 3:1, system-wide | a colour decision, before the components that carry it |
| Evidence for WCAG 2.2 AA across complete pages and processes | component evidence in Stage 5; full-interface assessment of the Stage 6 proof, combining automated checks and human evaluation |
| Component-specific token depth | provisional "none" (SPEC 0007 §9) until a component needs one |
| Licence, and the distribution channel that depends on it | alpha |
| How standalone Colors consumes `@stylos/ui` once it has its own repository | answered 2026-12-14 by the owner: a git dependency on the `ui-package` branch (§4.4, how the move is made) |

**The guideline set is a list of open questions with a file each.** SPEC 0013 created `docs/behavior/`, `docs/patterns/` and `docs/content/` complete and empty, plus nine more foundations; every file marked *Yet to fill* is something the system has not decided. They are not listed one by one here — the directory indexes are the list, and `npm run validate:rules` counts them. Filling one is per-topic work, scheduled when a component or a screen needs the answer, and the migration of the eight written foundations to the rule grammar is sequenced in that spec's §7.

**Deliberately unanswered before `0.4.0`:** the project's public contact details, responsive breakpoints (desktop-only scope makes them premature), automated skill installation, and React or any other framework adapter — the layering allows one and nothing asks for it.

**The first Stylos Figma plugin slice is built** under the owner’s 2026-10-23 direction (§4.4): color proposals from the editor, explicit destinations, review and in-place application, plus a palette return draft. Published colors load directly from the separately hosted Colors service; owner-only server saves and publication use the existing Pocket ID. Unpublished transfers to Figma and reverse exchange still use JSON files. Supporting every token collection and publishing a general plugin remain later work; none is on the current release critical path.

---

## 7. Risks

| Risk | Signal | Countermeasure |
| --- | --- | --- |
| The S5 estimate is untested against real pace | slices 1–2 take materially longer than a week each | re-price after them rather than at the end |
| A Zag machine is the wrong shape for a contract | two sessions on one pattern component | ADR 0002's revisit clause: behaviour by hand for that component, recorded in its contract |
| The consumer artifacts are written by hand and drift | a preview or a `registry.json` edited rather than regenerated | they are generators or they are not built |
| The proof screen gets skipped as "obvious" | `0.4.0` tagged without S6 | it is the gate |
| The agent-built half quietly becomes author-assisted | hints supplied mid-run and not logged | every question the agent could not answer from the artifacts is written down; that log is the deliverable |

---

## 8. Explicitly not in this plan

A dedicated native Stylos icon preset, mobile support, writing to Figma from the repository, framework adapters beyond Svelte, and any licensing or commercial work.

*Amended 2026-09-06:* a public documentation site was on this list and is no longer — the owner decided, explicitly, to publish the generated tree with the workshop inside it. SPEC 0011 is the work order; the deploy itself stays a manual act outside the plan.

*Amended 2026-09-15:* the tree now also renders the guideline set — every file, `Yet to fill` included, because before alpha the site is mostly how readiness is read. It is not a stage and gates nothing; it is a view of `docs/`, rebuilt with the rest (`ARCHITECTURE.md` §3).

---

## 9. After the core set — the milestones

The vocabulary — what a milestone is, how it differs from a release and from a wave, and why neither lives on a registry entry — is [`ARCHITECTURE.md`](ARCHITECTURE.md) §8. This section is the content: which decision waits on what.

**A milestone is not a size budget**: putting more into one moves the decision later, it does not make the milestone wrong. And **waves do not stop at the core set** — §4.1's numbering is continuous, so when the `0.1` milestone closes, alpha's checklist continues from wave 8 and §4.1 grows.

| Milestone | The decision it opens | Entries |
| --- | --- | --- |
| alpha | the decision that the library is ready for **internal distribution** — someone other than the author builds on it | Input Color, Input Date, Input Datetime, Input Email, Input Number, Input Password, Input Telephone, Input Time, Input URL, Multiselect, Select Cascade, Date Picker, Slider, Chips, Uploader, Queryfield, Avatar, Image, Table Cell Actions, Table Cell Boolean, Table Cell Checkbox, Table Cell Expand, Table Cell Image, Table Cell Link, Table Cell Person, Table Cell Tags, Table Cell Heading Checkbox, Table Toolbar, Pagination, Button Group, Button Dropdown, Breadcrumbs, Tabs Vertical, Scrollbar |
| beta | the decision that it is ready **outside** — a product that is not ours, with the states a real screen has and an API that will not move under it | Toast, Popover, Skeleton Loader, Data Info, Metric, Card, List, Tree, Person, Event, Asset, Logo, Feature List, Hero, Code Snippet, Charts, Header, Side Panel Menu, Steps, Flex Layout, Tag Interactive, Table Cell Multiline |
| 1.0 | the decision that the library is **complete and its API is a commitment** | Code Editor, Code Editor Text Area, Code Editor Toolbar, Edit Mode, Audio Player, Video Player, Carousel |
| Parked | no decision waits on these — mobile, which this plan excludes (§8) | Bottom Sheet, Pull to Refresh |

**Both tables are read, not copied.** `tools/lib/plan.mjs` parses §4.1 and this one on every build, so the views show the road this document states and no other. The `Entries` column is written as full registry ids — the only shorthand either table takes is `Radio Input / Label / Text`, which expands through the entry's `family`. An id named in either table that the registry does not hold fails the build; an entry named by neither is reported by `npm run validate:registry`.

Three notes, so they are not re-derived later:

- **A big layout component is worth less in a library than its size suggests.** Header and Side Panel Menu are assembled once per product and usually by hand; being in the library early buys little. That is why they sit in beta while much smaller things — Steps, Switcher — sit above or beside them. Hero is the same class of component.
- **The ten `Input *` entries read as one API repeated with a different type.** If that holds when the family is opened, alpha's checklist is much shorter than its count. That is inference from the registry, where the ten are identical in level, role and size; it has not been checked against the library.
- **Avatar and Image sit with the table cells** because every cell type names them, not because they belong to the table.
