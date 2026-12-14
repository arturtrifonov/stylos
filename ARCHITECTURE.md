# Stylos — Architecture

How the system is put together: what lives where, which source is authoritative for what, how artifacts are produced, and where the chain currently breaks.

**This document is normative.** It describes the system as it actually is on the date below — not as it is intended to become. Anything that does not exist is listed as not existing. History belongs in [`CHANGELOG.md`](CHANGELOG.md) and in git; a rule's rationale belongs beside the rule, in the `Why:` its block carries; rules of the design language belong in [`docs/foundations/`](docs/foundations/README.md).

**Status:** Pre-alpha · private, owner-led · last verified 6 September 2026

---

## 1. Sources of truth

Every domain has exactly one authoritative source. When two places disagree, the source below wins and the other is corrected.

| Domain | Source of truth | Location | How it changes |
| --- | --- | --- | --- |
| Variables, styles — the *values* | Figma | Figma cloud | by hand in the file |
| Components — the *contract* | YAML registry | `docs/components/registry/` | by hand, validated by `npm run validate:registry`, read with `npm run registry:view` |
| Components in Figma — one *implementation* of that contract | Figma | Figma cloud | by hand, or via skills through Figma Agent |
| Components in code — the other *implementation* (`@stylos/ui`) | Svelte and CSS sources | `packages/ui/src/` | by hand per SPEC 0009, slice by slice; validated by `npm run ui:check` and `npm run lint:css` |
| Rules — the visual language, behaviour, patterns, content | Markdown | `docs/foundations/`, `docs/behavior/`, `docs/patterns/`, `docs/content/` | by hand, validated by `npm run validate:rules` |
| Figma-specific authoring conventions | Markdown | `figma/`, including naming, foundations, icons and component readiness | by hand, applied by Figma skills; not rules of the global design language |
| How a rule is written, identified and cited | Markdown | `docs/RULES.md` | by hand |
| Design principles — what a rule has to be consistent with | Markdown | `docs/principles.md` | by hand, validated by `npm run validate:rules` |
| Skill behaviour | Markdown sources | `skills/src/` | by hand, compiled to `skills/dist/` |
| System structure, and the architectural decisions behind it | this document | `ARCHITECTURE.md` | by hand |
| The queue — what is worked when | Markdown | `PLAN.md` §4 and §9 | by hand, read by `tools/lib/plan.mjs`, never copied — see §8 |
| Canonical tokens | *derived* | `tokens/` | `tools/import-tokens.mjs`, from a Figma export plus `tokens/_naming.yaml` |
| Effect styles omitted by variable exports | Figma style record | `tokens/_styles.yaml` | recorded from Figma with style and variable IDs; checked by `tokens:check` |
| Figma-to-Stylos collection and mode naming | YAML | `tokens/_naming.yaml` | by hand, validated by `npm run tokens:check` |
| Special colour scale — the steps categorical roles take | YAML | `tokens/_special.yaml` | by hand, validated by `npm run tokens:check`; the roles are generated from it (FND-COLOR-14) |
| Icon preset — instance and default registrations | YAML | `assets/icons/manifest.yaml` | by hand; with the pinned font it reproduces every mark (FND-ICONS-14) |
| Compiled skill document | *derived* | `skills/dist/` | `tools/build-skills.mjs` |
| Published documentation | *derived* | `build/` | `tools/build-site.mjs`; uploaded by hand — see §4 |

**Values are authored where they are judged by eye; contracts are authored where they can bind more than one implementation.** Colours and dimensions are decided in Figma, so Figma holds them and `tokens/` imports them. A component's contract cannot be held by Figma, because Figma is one of the two things that must satisfy it — the Svelte package is the other, and neither can be authoritative over the other. A limitation of one tool would otherwise become a rule of the system. See [`docs/components/README.md`](docs/components/README.md).

Contract completeness follows STD-04 and is independent of implementation links. Component readiness requires a complete contract and verified Figma representation under [STD-05](docs/components/STANDARD.md#std-05--readiness-includes-verification-of-the-implementation); a code implementation alone cannot establish `ready`. The local validator checks required data and recorded verification evidence. Live implementation review and the error-free state of published components belong to [figma/components.md](figma/components.md).

**Amended 2026-10-04 — spacing contract clarified with the owner's approval.** [Spacing](docs/foundations/spacing.md) defines the shared base and ratio names, the use of semantic gap roles for explicit spacing, their aliases to the primitive scale, and the boundary between authored spacing and distributed free space. Its named optical-correction exception follows PRN-01; token values remain in the canonical record.

**Amended 2026-10-05 — typography boundaries clarified with the owner's approval.** [Typography](docs/foundations/typography.md) owns the text role and paired-measure rules, shared typeface and weight roles, English defaults, system-level typeface replacement, optional Element/Object profiles and normal-width headings. Typography is Confirmed; historical heading-width metadata is retained in the imported record but does not enter the frontend projection. Changes to weight values belong to shared token styling, not local component overrides. Figma style representation is documented in [figma/typography.md](figma/typography.md); frontend text-style projection and font delivery belong to the [package guide](packages/ui/README.md#typography-exports).

Canonical public names belong to the registry and naming guide. The correspondence with design names and frontend identifiers is described in [naming.md](docs/foundations/naming.md#3-contract-and-implementation-names); the package documents its exact [name conversion](packages/ui/README.md#name-conversion).

**Amended 2026-10-06 — motion ownership agreed with the owner.** [Motion](docs/foundations/motion.md) is Confirmed: the system owns shared duration, easing and visual-delay parameters, while component contracts choose their treatment from recommended profiles. Numerical values are maintained and tuned in tokens. Shared spatial parameters can be introduced when recurring motion needs justify them. Timing owns behavioural waits and display lifetimes; Motion owns any additional delay within the visual transition. The registry guide owns the recording format and its open representation question.

Authoring values in Figma is current practice, not a permanent commitment; moving them into the repository is an open intention with no date.

The relationship stays **one-directional**: the repository never writes to Figma. Holding the contract here does not change that — it means Figma is *checked against* the contract, not edited from the repository. Reasoning: decision 0001, retired with the rest of `docs/decisions/` and now only in git history (§5).

---

**Amended 2026-10-05 — accessibility assessment boundaries clarified with the owner's approval.** [Accessibility](docs/foundations/accessibility.md) retains WCAG 2.2 AA as the shared target and distinguishes component requirements, consumer conditions and full-page/process conformance. Figma evidence belongs in [component readiness conventions](figma/components.md#accessibility-evidence); native HTML, APG guidance, behaviour dependencies and the verification matrix belong in the [package guide](packages/ui/README.md#accessibility-implementation-and-verification). The [plan](PLAN.md) combines automated checks with human evaluation, first for component uses and then for the complete proof interface. Accessibility is Confirmed after the owner's review of the revised rules.

**Amended 2026-10-05 — component standard revised with the owner's approval.** The [component standard](docs/components/STANDARD.md) carries a Confirmed status and scope under the ordinary rule grammar. Contract completeness uses shared required-data checks in the site and validator, while readiness additionally requires Figma verification evidence. Publication conventions require the current published components to pass Figma checks without errors, without prescribing manual runs before publication; a successful later check needs no corrective action.

**Amended 2026-10-09 — content typography added at the owner's request.** FND-TYPOGRAPHY-10 defines complete style selection for ordinary content and direct font-token use in component implementations. `@stylos/ui/prose.css` applies the recorded body and heading styles to content HTML, sharing the declaration projection with `text.css`. It is a framework-independent foundation, outside the component registry, with medium body text by default and complete body-style selection through `data-text-style`; it requires neither text wrappers nor a Markdown parser. The package guide records its element mappings and integration boundary.

**Amended 2026-10-09 — document spacing approved and implemented at the owner's request.** FND-TYPOGRAPHY-11, FND-TYPOGRAPHY-12 and FND-TYPOGRAPHY-13 record the approved option B from the Figma typography study. The [Figma guide](figma/typography.md#document-spacing-reference) links its retained reference. The content stylesheet generator implements this contract with logical block margins, normal-flow margin collapse and direct-child boundary resets. Heading spacing uses semantic gap tokens and paragraph spacing comes from the selected body style. Storybook checks the rendered distances, including adjacent headings and wrapping content.

**Amended 2026-10-12 — workshop grouping approved by the owner.** Components are grouped by the verified Figma pages, with the page before the component in each story title. `apps/workshop/component-groups.json` records page membership for the story generator; authored examples use the same titles. Explicit meta IDs preserve existing story and documentation URLs. Default remains first after Docs, followed by Icons playground and distinct use examples.

**Amended 2026-10-09 — workshop navigation simplified at the owner’s request.** The story generator emits one Default playground per built component, with registry-derived Controls for its property values. Individual variant values no longer create navigation entries. Each implemented button’s and Link’s Icons playground follows Default. Static component-page previews continue to read the registry and shipped CSS independently of Storybook.

**Amended 2026-10-10 — frontend treatments unified with the owner's approval.**
Button, Tag and Tag Interactive have a single public component, API, stylesheet
and workshop section each. Registry `figma.sources` maps each `variant` to its
separate authored Figma set; generators continue to project props 1:1 from the
canonical API. Source mappings are validated for complete coverage, identity,
address and verification date and rendered as individual Figma links. No Figma
set is renamed or synthesized. Input/Label/Text remain separate where their
composition and single-line/multiline layouts differ. Removed component exports
and CSS imports have an explicit migration table in the package guide.

**Amended 2026-10-10 — Dropdown single-value selection.** The owner selected value selection before action menus. Dropdown remains a visual panel, with option content and optional back/search/actions bands supplied as snippets. DropdownItemDefault renders the plain option. The exported dropdownBehavior composes an external button with a plain single-choice panel using Zag Select; it owns keyboard navigation, typeahead, selection, dismissal, focus return and floating placement. The popup remains mounted for reversible entry and exit under FND-MOTION-19. Closed panels become inert and hidden from accessibility immediately. It does not implement searchable, nested or staged selection. Native scrolling uses shared token-based CSS from the Scrollbar slice. Live Figma verification corrected the list's fixed inline padding and confirmed that option text has no Vertical trim.

**Amended 2026-10-11 — Select.** The owner selected Select after the Dropdown slices. Select composes the Figma field, Label, Button Inner clear action and plain Dropdown options. The internal single-select adapter is shared with dropdownBehavior; the public external-trigger contract stays unchanged. A native select supplies form data, autofill, required validation, fieldset disabling and reset. Input Text and Select share verified field geometry and effect CSS; text trimming stays component-specific. The workshop adds Default, Icons playground and a compact Form example.

**Amended 2026-10-12 — Dropdown Parent navigation.** The owner selected Parent and nested navigation after Select. Parent is a native button; Default adds a native action mode while retaining its default listbox option mode. The exported dropdownNavigationBehavior uses Zag Popover for a single non-modal, portalled dialog. Mounted, named levels are revealed in place; the adapter owns the path, focus/scroll restoration, optional arrow/typeahead shortcuts and leaf value callback. Native buttons keep Tab and activation semantics. The existing Figma Back band and shared layer-3 surface profile are reused. At the owner’s request, internal levels slide out then slide in across their own width, without fading, with animated height while one frame remains continuous; interruptions retain their presented values and reduced motion switches immediately. The owner supplies a static level graph, buttons and values; this slice does not implement searchable options, cascading Select, staged selection or side-opening menus.

**Amended 2026-10-11 — Dropdown control rows.** Dropdown Item Checkbox and Toggle compose the existing native controls, inheriting the panel's size. Full-row labels own hit areas, and native focus draws only the outer row ring. Control rows use a named group; the Default listbox model is preserved. The separate dropdownControlsBehavior uses Zag Popover for non-modal opening, portalled focus order, dismissal and placement; the native controls and their owner keep values, form participation and reset. Shared row CSS carries the verified Figma geometry and treatments. Search, Parent navigation and staged Apply/Cancel are still later slices.

**Amended 2026-10-11 — native scrollbar styling.** The owner chose browser CSS with accepted platform differences. Shared `scrollbar.css` styles native overflow containers; Dropdown uses Figma’s small/absolute drawing treatment. Chromium/WebKit expose geometry and thumb states; standard CSS supplies a thin, token-coloured fallback. No custom ScrollArea or Svelte Scrollbar is introduced. Native gutter placement, thumb length and platform state rendering remain browser-owned.

**Amended 2026-10-11 — Layers and surface entry.** The owner established Layers as the shared classification for depth, separate from attachment and runtime stacking. Dropdown belongs to level 3; the earlier elevation-4 CSS is corrected to match the current Figma style verified across all ten variants; Tooltip belongs to level 2. FND-LAYERS-01 owns classification, FND-EFFECTS-05 selects shadows, FND-MOTION-19 selects explicit free/control-attached profiles by level, and FND-MOTION-18 governs edge panels. BEH-OVERLAYS-01 through BEH-OVERLAYS-04 define future owner-aware stacking; a numeric overlay manager is still open. Tooltip and Dropdown reuse `behaviors/surface-motion.ts` and `surface-motion.css`. The authored `tokens/_surface-motion.yaml` records explicit profiles using existing gap tokens and fixed scales; the token build projects the layer profiles and includes their provenance in its manifest. This record is a system decision, not a Figma export. Popover and Modal adopt their profiles when implemented. No component API changes are required.

**Amended 2026-10-11 — Fixed motion tokens at every level.** The owner replaced relative-level arithmetic with selection of existing gap tokens. FND-MOTION-19 supersedes FND-MOTION-17; the authored profile record covers levels 0 through 6 with explicit shift references and scales. Level 5 has a general floating profile; window-edge attachment independently selects the edge treatment under FND-MOTION-18. Generated CSS aliases the selected gap tokens directly, without multiplying by level.

**Amended 2026-10-11 — Component-owned surface profile.** The owner confirmed that each element declares its level, with zero meaning no elevation, and shared rules derive its effects and motion. The [UI package guide](packages/ui/README.md#surface-profiles) documents the web declaration: `data-surface-layer`, `data-surface-attachment`, and an attachment side for edge panels. `behaviors/surface.css` selects the elevation and spatial/timing profile without knowing component names. Button and Button Icon declare level 1 for Base/Outline and 0 for Ghost; Input Text declares level 1 on the field; Tooltip declares level 2/control and Dropdown level 3/control. Component CSS consumes the selected shadow, preserving inside strokes and focus/disabled effects. The motion adapter consumes the selected transforms and timing for reversible floating and edge treatments; a separate visibility node receives the surface timing. Independent CSS and static previews include the same declarations and shared profiles. Layers keeps the design rules; DOM attributes and CSS mechanics belong to the package guide. No consumer level prop or new component design is introduced; nested runtime stacking remains the separate pending overlay manager.

## 2. The three flows

**Amended 2026-10-24 — Accordion review.** The owner approved Accordion and
Accordion Header as `ready` after their component review. The other ten urgent
contracts remain draft. This scoped decision is recorded in the registry and
[review evidence](packages/ui/verification/accordion-2026-10-24.md); deferred
release-wide accessibility and publication checks still gate 0.3.0.

**Amended 2026-10-17 — urgent product integration under draft contracts.** The
owner expanded the starting set with Accordion, Alert Inline/Popup/Popup Timer,
Input Search, Progress Bar, Switcher, Tabs Horizontal and Text Area. Their public
contracts, plus Accordion Header, Switcher Item and Tab Item, were introduced
as `draft` even when implemented and exported; later owner reviews may promote
individual contracts. Contract status, implementation presence and core
membership are separate facts. Current Figma designs are the provisional visual
reference; limitations record obsolete nested definitions and unresolved design
choices. Search and Text Area share the field layer and native forms. Switcher
uses native radios; horizontal tabs use a framework-free roving-focus adapter
with consumer-owned panels. Alerts expose actions and bindable presence; their
host owns positioning and lifetime. Timer is a controlled presentation, not an
automatic-dismissal service. All generated types and stories still derive from
the registry; no version is bumped and no readiness or accessibility assessment
is inferred from a build.
Switcher Item Icon joined these dependencies on 2026-10-26 by owner decision,
as a separate icon-only segment matching its own Figma set. The owner approved
Switcher, Switcher Item and Switcher Item Icon as `ready` the same day. Tab
Item Icon joined Tabs Horizontal's dependencies on 2026-10-26 by the same
reasoning, and the owner approved the Tabs family as `ready` the same day.
Divider joined on 2026-12-13 by owner decision (issue #99) as a draft primitive,
because a product was already drawing its own line between list rows.
Mark joined the same day (FND-ICONS-15): a product's own shape in an icon slot,
kept out of the icon set, with no Figma component.
Uploader joined the same day (issue #104): a native file input in a drop zone
that checks dropped and chosen files against one set of rules.

**Amended 2026-10-12 — Modal and Drawer together, selected by the owner.** The two layouts compose one private window frame with the verified five size profiles and native Button/Button Inner controls. Their native dialog adapter owns bindable visibility, interrupted Motion, Escape, focus restoration and modal scroll locks. Modal uses the browser top layer and level-6 free motion; Drawer is non-modal with physical left/right edge travel and owner-confirmed elevation 5. Drawer scrolls only its content, using the verified medium/absolute scrollbar. Anchored adapters portal into the owning dialog outside its clipped panel and close with that owner. Explicit window action callbacks retain native click events. No dimming colour is invented for the absent Figma backdrop.

**Amended 2026-10-12 — Table core.** The owner selected the basic table before Modal. The web default is medium, selected by the owner independently of the Figma set default. Four native Svelte components render th/td/tr and share verified Figma cell geometry and row density through a size context. Consumers supply table/thead/tbody/colgroup and the column widths; `stylos-table` establishes native fixed layout without flex rows or spacer cells. Row inline insets and heading block padding are applied to native cells, preserving aligned columns. Header controls compose Button Inner and report native click events to the data owner; sorting and filtering remain controlled. Text keeps Figma leadingTrim=NONE and full DOM strings. Row background hover follows the current Figma coupling to banding, with shared micro/linear Motion. Standalone static previews receive valid native table scaffolding.

### 2.1 Tokens

```
Figma Variables ──manual export──▶ tokens/*.yaml ──tokens:css──▶ packages/ui/dist/ ──▶ @stylos/ui
                                        ▲       │
                  tokens/_naming.yaml ──┘       └──▶ npm run tokens:report
```

Variables are authored in Figma. An export is made by hand and handed to `npm run tokens:import`, which folds Figma's ten collections into nine canonical ones, including Motion durations and easing curves, and writes `tokens/*.yaml` — the record everything else reads. **The exported files are not committed**: read once, then discarded. `npm run tokens:check` verifies the record against itself, since `ref` and `values` are deliberately redundant.

`npm run tokens:css` projects the record onto CSS custom properties — `tools/build-css.mjs`, writing `packages/ui/dist/tokens.css` and a `tokens.json` manifest beside it (SPEC 0007). It is a projection, not a second record: it reads `tokens/*.yaml` and nothing else, improves no value on the way through, refuses to run on a set that fails `tokens:check`, and its output is not committed. The command is `tokens:css`; there is no `tokens:build`. Its reader is `@stylos/ui` in `packages/ui` (SPEC 0009): every component's CSS is `var(--stylos-…)` references and nothing else, and `tokens:css` runs as the package's `prebuild` (via `npm run ui:generate`, which also generates the props types and the Storybook stories from the registry).

**Break:** the export is still manual and has no cadence. Nothing detects that Figma has moved on, so `tokens/` is only as current as the last person to import. What `npm run tokens:check` does catch is drift *within* the record — an alias that no longer agrees with the value beside it, or a mode dependence that is not declared.

**Amended 2026-10-21 — special colours are generated.** At the owner's
decision, categorical colour roles are no longer exported from Figma or
imported. `tokens/_special.yaml` records one scale of its own, starting from the
`warning` steps; loading the canonical set generates its eleven role templates
for every palette hue group except `mono`, and adds them to `color`, so every
reader sees one set of roles (FND-COLOR-14). The import drops Figma's special
variables and warns where they differ. The flat `surface/special/<hue>` roles
were withdrawn; `text/special/<hue>` keeps its names. The same import brought
lighter light-mode steps for `warning`, `danger` and `success`.

Effect styles omitted by variable exports are recorded separately in
`tokens/_styles.yaml`. The CSS projection emits `focus/base` as
`--stylos-focus-base`, preserving its ordered shadow geometry and both halo
colours while referencing the canonical shadow-colour roles. Collection imports
leave this record intact; style updates require a fresh Figma read.

**Amended 2026-10-23 — base colour editor, first slice.** The owner selected
editing Stylos's base tokens before consumer themes. `apps/colors` is an
independent application adapted from Huetone; `npm run colors` runs it
locally. Its snapshot is generated through `loadCanonical`, with semantic
references, alpha and generated special roles retained. Browser drafts edit
palette values in light and dark independently and preview the dependent roles.
At the owner's follow-up, they also add hue rows and interpolated step columns;
new hue groups use the existing special scale. Original LCH coordinates survive
editing, reload and export, with explicit out-of-sRGB markings and a Make colors
displayable action. Changes format v2 carries additions and coordinates while
retaining v1 draft compatibility; the browser validates HEX projections on import.
Export/import carries original values and a source fingerprint; `colors:review`
validates the complete file against the current source without writing canonical
records. Browser and CLI use the same gamut projection. Review checks the
proposed palette through the canonical resolver and CSS builder; its optional
preview directory contains CSS, a token manifest and role impact data. This
slice does not change Figma's authoring ownership or write canonical tokens.
Editor commands record palette and coordinate state together in a bounded,
current-session undo history; reset and file replacement are reversible commands.
The palette uses page flow while the desktop inspector can scroll independently.
Role previews group canonical paths by area, intensity, family and state, with
contextual and swatch presentations sharing the same resolver.
**Amended 2026-11-04 — Svelte interface, role and scale editing.** At the owner's
direction the interface moved from React to Svelte 5 on `@stylos/ui`, so the
editor is a consumer of the system it edits; Huetone's graph was ported by hand
and its colour engine kept, with the MIT notice. Its chrome uses released tokens;
a draft shows only in previews. The draft format moved to version 3: alongside
palette changes it carries role bindings per theme and steps of the authored
special scale, each with the binding it replaces, and versions 1 and 2 still open.
A role takes any palette step; a scale line applies to every hue, so a per-hue
exception does not exist (FND-COLOR-14). `colors:review` applies both to the
proposed set before the CSS build, and `--out` adds a proposed `_special.yaml`.
No canonical file is written. Role bindings return through Figma and `tokens:import`;
the scale is authored, so nothing imports it and a person adopts the proposal.
**Follow-up 2026-10-24 — neutral lightness preview.** Grayscale pins a preview;
holding physical B activates it temporarily outside editable fields. Samples
use zero chroma at the same lightness in the selected colour space, retaining
raw palette coordinates and role alpha. This is session-only display state;
palette data, graph editing, history, contrast metrics and transfers are unchanged.
**Follow-up 2026-10-23 — owner-requested Figma plugin.** `apps/figma-tokens`
implements the color transfer as an account-library plugin. Send to Figma exports
complete source/draft palettes and role references. The plugin explicitly maps
collections/modes, reviews additions and updates, preserves variable IDs and
writes aliases plus composed opacity. Source conflicts and changed previews
stop application; a failed operation rolls back its own writes. A palette return
file opens as a browser draft. Canonical repository records continue through
Figma export and `tokens:import`; no authored override layer is introduced.
The first slice covers color variables, not other token types or publication.
Its native form panel starts with a readiness handshake; request IDs correlate
responses, optional relaunch metadata cannot interrupt startup, and a browser
harness executes the complete panel against the real entrypoint with simulated
variables. Source and verification limits are in `apps/figma-tokens/README.md`.
The static Colors bundle can be hosted independently or optionally carried by
the documentation site; hosting does not grant write access to Stylos or Figma.
**Follow-up 2026-10-23 — owner-requested separate hosting.** `deploy/colors`
packages the prebuilt editor behind the existing Hetzner Caddy proxy, in a
separate Docker Compose service on its external `web` network. Each build also
projects the canonical snapshot to the existing Figma bundle format at
`stylos-colors.figma.json`, with anonymous read-only CORS on the host.
The editor is deployed at `https://colors.arturtrifonov.com`. The Figma panel
loads that public bundle automatically and exposes Refresh with source
version/time feedback and a fingerprint tooltip; a refresh invalidates the previous review. Local
file/paste import remains available for browser drafts and offline transfers.
**Follow-up 2026-10-24 — comparison-first plugin.** Loading also compares the
source with current variables automatically, without writing. Mapping/options
remain available in a collapsed section; ambiguous targets still require a
choice. The result distinguishes new variables, updated mode values, unchanged
values and alias-bound roles following palette edits. Apply remains explicit
and retains its before/after report; a matching file reports no writes.
**Owner follow-up 2026-10-29 — separate native export and plugin protocol.**
The editor's download action emits standard DTCG documents per collection/mode
for Figma's built-in import. Special has separate `color.special` mode files;
this projection neither migrates existing Figma variables nor changes canonical
token names. sRGB values retain alpha; Figma extensions record alias targets and
composed-color opacity in the existing export syntax. The server endpoint retains
its versioned full transfer for the plugin, including provenance and comparison
metadata. An advanced local plugin-transfer download remains available.
**Owner amendment 2026-10-23 — public editing, private Stylos saves.**
`apps/colors-server` adds an optional Node API beside the static editor. The
existing Pocket ID instance at `id.arturtrifonov.com` serves a separate Colors
OIDC client, with a dedicated owner-only group. The API also allowlists the
owner subject; shared Heuristica identities do not inherit editor rights.
Authenticated saves require the session, same-origin CSRF token and working
revision. The stored working copy is private; Publish colors explicitly
promotes that saved revision to the public bundle read by Figma. Both records
persist atomically with revision history in the host data volume. Everyone can
still import supported JSON, open published colors and edit/export local drafts.
Client credentials never enter browser/plugin code. Sessions expire and are
lost on API restart; saved records persist. This service does not change the
canonical repository import path or publish the Figma library.
**Owner decision 2026-11-25 — standalone Colors, not yet built.** Colors is to
become a standalone editor in which Stylos is one project: it owns project data,
infers a project's structure from an import (Figma's variable export first),
keeps several projects, and reaches them through a pluggable storage layer whose
hosted instance serves the owner only. Figma stays an import source and export
target, never a synchronised source of truth, and the canonical `tokens/` path
above is unchanged. The work order is in [`PLAN.md`](PLAN.md) §4.4, which holds
the decision in full. *Step 1 built, 2026-12-14:* the editor holds a general
`colors-project` document (`apps/colors/src/project.mjs`) — any number of themes,
a themed or shared palette, roles bound to colours, roles or values, hue-family
rules — and Stylos is read into it and written back in its own draft format, so
everything above still holds for Stylos. A project file opens as its own
session. *Step 2, first slice, 2026-12-14:* the editor reaches kept projects only
through a storage interface (`apps/colors/src/storage.mjs`); the browser keeps
several projects in IndexedDB, each with a draft and saved revisions, beside the
built-in Stylos entry. *Step 2, second slice:* the owner's server keeps
projects the same way, each with every revision and its own public address
(`/projects/<id>.json`); the Stylos records live in its `stylos` project behind
the unchanged `/api/stylos` and `/stylos-colors.figma.json`. Import is not yet
built. *Moving out, 2026-12-14:* Colors and its plugin move to
`arturtrifonov/colors` (`PLAN.md` §4.4, how the move is made). What stays here
is the Stylos side of the contract: the snapshot at `/colors/stylos.json`, the
`@stylos/ui` package on the `ui-package` branch that Colors installs from git,
and `colors:review`, which reads a Colors draft through its own copy of the
format in `tools/lib/color-changes/`.

### 2.2 Components

The code package separates DOM behaviour in `packages/ui/src/behaviors/` from
Svelte wrappers and component CSS. Tooltip uses Zag.js's vanilla adapter for
hover, focus, dismissal and floating placement; its wrapper supplies the trigger
and lifecycle, while CSS uses shared Motion tokens for visibility transitions.
Button's base, outline and ghost variants use native buttons for activation, keyboard focus, disabled and form behaviour. The treatments share one markup definition, geometry and local-state Motion in `behaviors/button.css`; each treatment supplies its Figma colour roles, border and shadow. The unified registry records web integration properties; the event property kind generates the onclick callback alongside the other props. The package guide records the integration contract and verification limits.

**Amended 2026-10-10 — Button Icon.** One ButtonIcon API maps base, outline and
ghost to the three authored Figma sets. Its stylesheet imports Button treatments,
state behaviour and Motion, adding only the square target and centred Element-run
icon geometry. Native buttons retain form integration; the consumer supplies a
decorative icon snippet, an action name and any contextual Tooltip.

**Amended 2026-10-10 — native Radio grouping.** Radio Input owns a native input;
Label and Text compose it. The framework-free adapter mirrors native checked
values to each option's binding, because the browser emits change only on the
newly selected radio. The browser owns group identity (nonempty name, form
owner and tree), keyboard navigation, required validity and form submission.
The adapter also reads the result of native reset after dispatch, respecting
cancellation and disposal. It supplies no replacement group widget or keyboard
model. Drawing-only hover, active and focus stay outside the public API.

**Amended 2026-10-10 — binary native Toggle.** Toggle Input uses a native
checkbox with the switch role and reuses the framework-free checkbox adapter
for binding and reset. The public selection contract is false/true; Figma mixed
remains drawing-only by the owner’s decision. Label and Text compose Input,
using the recorded track/thumb geometry and the local-state Motion profile
for surface changes and thumb travel. Text centres the track on its first line.

**Amended 2026-10-10 — interactive Tags.** Tag Interactive's fill and outline variants
reuse static Tag geometry and cap-height trimming. Native buttons own activation,
form behaviour and disabled semantics, while shared CSS supplies browser-derived
hover, press and keyboard focus with micro/linear surface transitions. No persistent
selection or separate icon action is exposed; static Tag treatments remain labels.

**Amended 2026-10-10 — native Input Text.** The single-line native input covers
the entire field; decorative icons and suffix overlay it without intercepting
pointer events. A framework-free adapter measures their widths to reserve text
padding. The existing Label supplies native association and described supporting
text. Value binding and browser interaction replace drawing-only filled, hover
and focus properties; read-only and disabled remain distinct native modes.
Focus crossfades complete effect layers through opacity using micro/linear
Motion, preserving their geometry; reduced motion makes the change immediate.

```
docs/components/registry/*.yaml  ──▶ figma.node_id ──▶  the component in Figma
                │
                ├──▶ build/components/ (generated, gitignored)
                ├──▶ the Figma description (composed; carried across by hand)
                └──▶ build/ — the site (published by hand, SPEC 0011)
```

Components themselves live in Figma. Their whole contract — level, role, purpose, boundaries, public API, accessibility findings, sizing model, limitations, relations — lives as one YAML file per component under `docs/components/registry/`, with the path mirroring each component's Figma `/` hierarchy. 96 components were imported from an Airtable export on 20 August 2026; Airtable is retired as a source. Hand-editing the YAML is the expected workflow, and there is no second document. Everything a reader meets is composed from the entry: the readable page ([`docs/components/STANDARD.md`](docs/components/STANDARD.md)) and the component's description in Figma, built from `summary`, the first `use_when` and the first `do_not_use_when` rather than authored ([`registry/README.md`](docs/components/registry/README.md)). Nothing inside Figma is documentation in its own right; what is written there is the registry, rendered.

`npm run validate:registry` checks the registry **against itself**: references resolve, ids are unique, each file sits at the path its id implies, any `figma:` block could address a real node, and every contract field that is present is internally consistent — a status or kind inside its vocabulary, a default among its property's values, a variant count that matches the product, a controlled group that is adjacent, a sizing model with both default axes, per-axis adjustment permissions and a run written as token names that resolve against `tokens/`, a value with a finding and a reason for shipping it. It separates contradictions (exit 1) from findings a human has to settle — a one-sided relation, a child at or above its parent's level, a contract missing narrative fields (exit 0). It does not check the registry against Figma.

Property kind describes the contract's role, not just its storage: `text` carries textual content, while `string` carries an identifier or another non-text string value. Both generate TypeScript `string` props; their defaults and example values are checked as strings. `Icon.name` is the first `string` property. Global naming and relative property order live in [`docs/foundations/naming.md`](docs/foundations/naming.md); Figma's property representations and panel projection live in [`figma/naming.md`](figma/naming.md).

`npm run build` renders the whole set into `build/` — the front page, the guideline set, the registry view, one page per component, and `assets/` beside them — and it is the command that produces an uploadable tree; `npm run build:publish` additionally builds the Storybook workshop and Colors editor and copies them in at `build/storybook/` and `build/colors/`, which is the tree the site (SPEC 0011) is published from. The front page presents the system as designed and derives every mark of what exists — the Planned badges, the counts, the charts, the Storybook link — from the repository at build time, so it is never edited to match reality. `npm run registry:view` renders the registry view alone as one self-contained HTML file, where relations are links rather than files to open, and every row links to that component's page. `npm run components:view` writes those pages — one per entry under `build/components/`, the contract laid out to be read rather than parsed. It is also the one place the two records meet: a contract records dimensions as token names, and the page resolves them against `tokens/` at build time and shows the value with the name, so the scale stays legible without a number ever being copied into a contract. The pages are also the token set's first consumer in the other direction: colour, radius, the type scale and both families are resolved from `tokens/` by `tools/lib/theme.mjs` on every build and emitted as custom properties, so no Stylos value is transcribed into a stylesheet. That is a theme, not the CSS build of [`PLAN.md`](PLAN.md) Stage 5 — the pages are hand-written HTML and use no Stylos component. Two flags are derived at build time and never authored: `documented` (the contract carries a summary, a purpose, a `use_when` and a description on every property) and `linked` (a Figma node is recorded). Neither output is committed — both are cheap to rebuild and would put a diff the size of the whole registry into every registry change.

**Sizing contract amendment — 2026-10-04.** Each recorded sizing model declares `hug`, `fixed` or `fill` and an external adjustment permission per axis. The type explains how a dimension is determined; fixed dimensions may change through public `size` choices or a supported consumer-chosen value. Its `intent` explains supported overrides and relationships between dimensions. The validator requires these fields, and component pages show width and height permissions separately. Figma sizing representation and inspection conventions live in [`figma/sizing.md`](figma/sizing.md), while [`docs/foundations/sizing.md`](docs/foundations/sizing.md) owns the system contract.

An entry carries a `figma:` block naming the file and node it is implemented by, with a `last_verified` date. Readiness requires it ([STD-05](docs/components/STANDARD.md)); contract completeness does not. The address records the representation independently of how much contract data has been written.

**What the address does not do is detect anything.** Nothing polls Figma: a component renamed, added or removed there still produces no signal here, and `last_verified` is the only freshness the repository has — a date a person set, aging on its own. The address makes divergence checkable by hand, not detected.

### 2.3 Operations

```
skills/src/*/SKILL.md  ──build──▶  skills/dist/stylos-figma-agent.md  ──copy/paste──▶  Figma Agent  ──▶  edits Figma
```

Four skills are authored as modular Markdown under `skills/src/`, combined with the target wrapper in `skills/targets/`, and compiled by `tools/build-skills.mjs` into a single importable document. The Agent then performs auditable operations on the Figma library.

This is the only closed loop in the system, and the only automated step anywhere in it.

**Break:** installation is manual. The document is pasted into the Agent by hand, on no cadence, and nothing here can tell that it was. It is no longer *unversioned* — the build has appended each source's `metadata.version` to its description since 2026-08-24, so the loaded build names itself (§5).

---

## 3. Artifacts

| Artifact | Produced from | By | Committed |
| --- | --- | --- | --- |
| `skills/dist/stylos-figma-agent.md` | `skills/src/`, `skills/targets/` | `tools/build-skills.mjs` | yes |
| `docs/components/registry/*.yaml` | Airtable CSV export | `tools/import-component-registry.mjs` | yes — hand-edited since; the importer is retired |
| `build/` — the whole site, `build/storybook/` included when built | `docs/components/registry/*.yaml`, `tokens/`, `assets/`, `PLAN.md`, `figma/README.md`, `apps/workshop/storybook-static/` | `tools/build-site.mjs` | no — derived, rebuilt on demand |
| `build/registry.html` | `docs/components/registry/*.yaml` | `tools/build-registry-view.mjs` | no — derived, rebuilt on demand |
| `build/guidelines.html`, `build/guidelines/**` — the guideline set, one index and a page per document | `docs/foundations/`, `docs/behavior/`, `docs/patterns/`, `docs/content/`, `docs/principles.md`, `docs/RULES.md`, `docs/components/STANDARD.md` | `tools/build-guidelines-view.mjs` | no — derived, rebuilt on demand |
| `docs/components/registry/import-source/*.csv` | Airtable | manual export | yes — immutable snapshot |
| `tokens/<collection>.yaml` | a Figma export and `tokens/_naming.yaml` | `tools/import-tokens.mjs` | yes — generated, never hand-edited |
| `tokens/_styles.yaml` | Figma effect styles omitted from variable exports | recorded from Plugin API reads with source IDs | yes — maintained separately from collection imports |
| `tokens/_history.yaml` | each import run | `tools/import-tokens.mjs` | yes — generated, never hand-edited |
| `packages/ui/dist/tokens.css`, `tokens.json` | `tokens/*.yaml` | `tools/build-css.mjs` | no — derived, rebuilt on demand |
| `packages/ui/src/components/*/props.ts` | `docs/components/registry/*.yaml` | `tools/build-ui-types.mjs` | no — derived, rebuilt on demand |
| `packages/ui/dist/icons/<name>.{js,d.ts,svg}`, `packages/ui/src/components/icon/icons.ts` — every mark of the icon preset, and the registered ones | `assets/icons/manifest.yaml` and the `material-symbols` font pinned by `package-lock.json` | `tools/build-ui-icons.mjs` | no — derived, rebuilt on demand |
| `apps/workshop/stories/generated/` | `docs/components/registry/*.yaml` | `tools/build-ui-stories.mjs` | no — derived, rebuilt on demand |
| `packages/ui/dist/package/` | `packages/ui/src/` | `svelte-package` | no — derived, rebuilt on demand |
| `apps/workshop/storybook-static/` — the workshop | registry-generated stories and authored compositions | Storybook | no — derived, rebuilt on demand |
| `apps/colors/dist/`, optionally `build/colors/` — the base colour editor | `apps/colors/src/`, canonical palette/color and special scale | `npm run colors:build`; the site refreshes the snapshot when copying the bundle | no — derived, rebuilt on demand |
| `build/ui-release/` — Stage 5 build/browser evidence and CSS-only smoke page | the core membership in `PLAN.md`, registry APIs and implemented wrappers/CSS | `tools/check-ui-release.mjs`; browser checks record their own results | no — evidence is rebuilt, with a source fingerprint |
| `packages/ui/dist/css/<name>.css`, `dist/css/stylos.css` — the CSS export, per component and in aggregate, consumable without Svelte | `packages/ui/src/components/<name>/<name>.css` | `tools/build-ui-css.mjs` | no — derived, rebuilt on demand |
| `packages/ui/dist/fonts.css`, `dist/assets/fonts/` — the font export: the `@font-face` rules and woff2 subsets behind the families `tokens.css` names | `assets/fonts/`, `FONT_FACES` in `tools/lib/theme.mjs` | `tools/build-ui-fonts.mjs` | no — derived, rebuilt on demand |
| `figma/text-styles.yaml` — the record of the Figma text styles, aliases into `tokens/`, never raw values | a Plugin API read of the Styles file (Figma has no export for Styles) | `tools/import-styles.mjs` | yes — generated, never hand-edited |
| `packages/ui/dist/text.css` — the text-style export: one class per recorded style, every value a `var()` into `tokens.css` | `figma/text-styles.yaml` | `tools/build-text-css.mjs` | no — derived, rebuilt on demand |
| `packages/ui/dist/prose.css` — recorded body/heading styles and approved document spacing | `figma/text-styles.yaml` and the document-spacing contract in `docs/foundations/typography.md` | `tools/build-prose-css.mjs`, sharing the text-style projection | no — derived, rebuilt on demand |

The registry importer ran once, on 2026-08-20. It deletes and rewrites every file rather than merging, so it is kept as the record of how the registry came to exist and refuses to run without `--overwrite-hand-edits`.

**Amended 2026-10-21 — the whole icon preset is built.** At the owner's
request, `npm run ui:generate` draws every name the pinned font package declares,
about 3,900 marks, in about a second; the separate `icons:import` step and the
committed `assets/icons/svg/` are gone (FND-ICONS-14, which supersedes
FND-ICONS-08). Each mark is its own module, so a consumer imports the marks it
uses and registers them with `registerIcons`; the manifest's registered marks
resolve without that step. Icon resolves names through that reactive registry.
Static previews draw the registered marks from the font directly.

**Amended 2026-10-17 — local dark token scopes.** Generated `tokens.css` emits
the complete explicit dark body for `[data-theme="dark"]` on any element, so a
subtree can select dark colours, shadows, focus effects and `color-scheme` inside
a light page. Default and automatic theme selection stay on the root. Theme
inheritance follows the actual DOM; portaled surfaces need a themed container.

---

## 4. What does not exist

Stated explicitly so it is never assumed.

- **A deployed documentation surface.** *Amended 2026-09-06:* the site itself now exists — `npm run build` renders a real front page, the registry view and the component pages as one publishable tree, and `npm run build:publish` folds the built Storybook workshop into it at `build/storybook/` (SPEC 0011). What still does not exist is the deployed instance: uploading the tree to `stylos.arturtrifonov.com` is the owner's manual act, on no cadence, and nothing here knows whether the published copy is current. Normative documentation is still Markdown in git; the site is a derived view of it.
- **Per-component contracts.** The standard, the schema, the validator and the page generator exist; most entries still carry the inventory record only. How many is derived — `documented` in the registry view — rather than restated here.

---

## 5. Known breaks

Ordered by cost of leaving them.

1. **The token record is stale by default.** The import mechanism exists; the habit does not. Neither a script nor a person can rely on `tokens/` reflecting the live Figma file.
2. **Most contracts are still not exercised by a real build.** *Narrowed 2026-09-06 — the line used to read "nothing is validated by a real build", and that stopped being true when `@stylos/ui` landed:* `npm run ui:check` now generates the token CSS, the props types and the stories from the record and type-checks the built components against them, so the tokens and the implemented contracts are exercised on every run. What remains of the break is coverage: the implemented subset is derived from component directories and the registry. Inventory entries outside it still describe components that no package build has exercised.

3. **The retired specs and decision records left content with nothing carrying it.** `docs/specs/` and `docs/decisions/` were deleted on 2026-09-10 — sixteen work orders and two decision records, four of the specs still open at the time. Most citations of them were provenance ("built by SPEC 0008") and read as well without the link. Some were not. `PLAN.md`'s `0.2.0` gate cites SPEC 0009 §3 for the props ↔ `api` mapping; `tools/README.md` cites SPEC 0010 §2.2 for the independent CSS export, SPEC 0012 for the emitted icon shape and SPEC 0001 for the token pipeline's reasoning; `PLAN.md`'s risk table leans on ADR 0002's revisit clause for Zag.js. Those sections are in git history and nowhere in the tree, so a reader who needs one has to know it was deleted before they can find it.

**Three breaks closed, 2026-09-04.** *Registry and Figma are unlinked* — a contract carries `figma.node_id` and `last_verified`, so divergence is checkable by hand for every entry that has one; the entries that do not are the ones with no contract, which §4 already states rather than counting twice. *Documentation is split across two homes without a rule* — there is one source, the registry entry, and both the generated page and the Figma description are composed from it (§2.2). *Skill installation is unversioned* — `tools/build-skills.mjs` has appended each source's `metadata.version` to its description since 2026-08-24, and the loaded build names itself.

---

## 6. Document hierarchy

**Normative — these places, nothing else:**

| | |
| --- | --- |
| `ARCHITECTURE.md` | how the system is put together |
| `docs/RULES.md` | how a rule is written, identified, cited and retired |
| `docs/principles.md` | what the system values when two options both look defensible |
| `docs/foundations/` | the visual language — what a surface is made of |
| `docs/behavior/` | the laws components inherit — how anything responds to a person |
| `docs/patterns/` | one decided answer per recurring task |
| `docs/content/` | the words |
| `docs/components/registry/` | the component inventory |

**Derived:** `skills/dist/`, `tokens/*.yaml`, `CHANGELOG.md`.

**A rule is a block with an ID**, in the grammar [`docs/RULES.md`](docs/RULES.md) fixes, so that a contract, a skill or a test can cite one and `npm run validate:rules` can fail a citation that points at nothing. Most of that set is empty and says so: a file marked *Yet to fill* is a place for a rule, not a claim that one exists (SPEC 0013).

An open question is anything not settled by a rule in one of those four directories or by this document. It is not tracked as a separate list, because a separate list drifts from reality; open questions are attached to the stage that answers them in [`PLAN.md`](PLAN.md), or listed under `## Open` in the file that would settle them.

---

## 7. Conventions

- **Language:** English, throughout the repository, including commit messages.
- **Rules go in the four guideline directories** — `docs/foundations/`, `docs/behavior/`, `docs/patterns/`, `docs/content/` — one file per topic, each rule with an ID and its reasoning beside it, in the form [`docs/RULES.md`](docs/RULES.md) fixes. Everything else is a rule or a `CHANGELOG.md` line: `docs/decisions/` and `docs/specs/` were retired on 2026-09-10, and a decision that is not a rule is now recorded where it lands — in this document, in the guideline it changes, or in the release notes (§5).
- **Generated output is never edited by hand.** Change the source and rebuild.
- **Stage 5 acceptance is reproducible.** Acceptance commands first rebuild the UI artifacts, then check core coverage, fresh props, packaged rendering, CSS/font exports and all variant combinations, including visibility gates. Both SSR and the browser alias the component entry to `dist/package/index.js`. TypeScript's `rewriteRelativeImportExtensions` emits `.js` references to packaged modules while preserving `.ts` source imports. The fingerprint covers source inputs, fonts/text records, actual dist bytes and the independent HTML; changed inputs invalidate a running browser session. SSR checks whole class tokens and forwarded variant attributes, and runs in CI. The separate browser harness records rendering, deferred errors/warnings, loaded font faces, Default-composition axe results after finite motion settles, and CSS-only footprints. `ui:verify:results` rejects missing, malformed, incomplete, failing or stale evidence. The harness also serves a guided Orca walkthrough at `/orca.html`, one scenario per fresh page load from `tools/ui-release/orca-plan.mjs`, which names the served commit and warns when it does not contain `origin/master`; answers stay in the browser until its summary is recorded. `/figma.html` renders every variant of a Figma component set beside its screenshot and compares sizes, from reference data collected through the Figma MCP into `build/figma-compare/`. No visual-parity or screen-reader support claim follows; the [acceptance record](packages/ui/verification/0.2.0.md) keeps manual evaluation results. Packaging scratch files under `.svelte-kit/` are generated and ignored.
- **Figma exports are not kept.** `npm run tokens:import` reads one and writes `tokens/`; the export itself is discarded. History lives in git.
- **Figma is never written to from this repository.** Explicit non-goal until a reliable round trip exists.
- **A CSS or platform feature may be relied on once it is [Baseline Widely available](https://web.dev/baseline)** — supported across the core browser set, and stable there for the period Baseline defines. This is deliberately not a list of browsers. Baseline can be checked mechanically, because `web-features` data answers "is X widely available" with a lookup rather than a judgement call. It is also maintained by someone else: a version list written here ("last 2 versions of…") would be stale within a quarter, and nobody would re-check it on a schedule. It is stricter than the scope needs, because Baseline's browser set includes mobile browsers and Stylos is desktop-only; that is accepted, and the exception covers it. **A feature below the floor may be used where the code states which feature it is, why it is used, and what happens in a browser without it** — a `@supports` fallback, or a degradation that loses polish but not function. An exception nobody wrote down is a bug. This is a constraint on the build and not a rule of the design language, which is why it carries no rule ID: that a browser supports a feature is never a reason for a design to use it, and the only power the floor has over a design is to rule out what cannot be built.
- **`master` is the release line, reached only by pull request.** Nothing is committed to it directly and nothing is merged into it locally: work branches from `master`, goes up as a draft with `gh pr create --draft`, passes CI, and lands by squash-merge on GitHub. On the owner's word that it is ready, an agent session asks Codex for a review, settles its findings and merges ([`CLAUDE.md`](CLAUDE.md), added 2026-11-16). The git hooks in `.githooks/` and the shared `.claude/settings.json` enforce this locally; branch protection enforces it on the server. Built by SPEC 0008.
- **A pull request is not a release.** A release is a decision, taken when a stage gate in [`PLAN.md`](PLAN.md) §1 is met, or when one of the three versioned things — a registry contract's `api`, the `tokens/` set, the published Figma library (§9) — changed in a way that has to be named and handed to a consumer. Everything else accumulates under `## [Unreleased]` in `CHANGELOG.md` until a release carries it out, and bumps no version.
- **Definition of done for a pull request:** `npm test`, `npm run validate:registry`, `npm run validate:rules`, `npm run validate:skills` and `npm run tokens:check` all pass; every document describing a capability the PR changes is corrected in the same PR; a `## [Unreleased]` line is added when the change is worth a release note; generated output changes only by rebuilding its source.

---

## 8. The queue: milestones, releases, waves

Three words for three different things. "Where are we" is unanswerable when they are used interchangeably, which is how the Airtable batch numbers came to be read as a plan.

**A milestone is a decision about distribution.** `0.1`, `alpha`, `beta`, `1.0`. `0.1` opens the decision that the Figma library is published and can be built against; its checklist is `PLAN.md` §4, which is why it is the one milestone §9 does not list. The list under it is the checklist that decision waits on: everything in it done and the decision is open; anything missing and it is not. A milestone is deliberately **not a size budget** — putting more into one moves the decision later, it does not make the milestone wrong, so including something is cheap and leaving it out is not. Every registry entry carries exactly one, and `Parked` is a real value: work no decision waits on.

**A release is a tag.** A number, chosen in `CHANGELOG.md` at the moment it is cut. How many releases fall between two milestones, and which number a milestone ships under, is not decided in advance and is written nowhere until it happens.

**A wave is a unit of work** — a few components that end in something that renders, small enough to close. Waves are numbered continuously across the whole road and never restart inside a milestone. They exist only where the horizon is close enough to cut them, so an entry with a milestone and no wave is unsequenced work, not a gap.

**Both tables live in [`PLAN.md`](PLAN.md) and nowhere else** — §4 the waves, §9 the milestones — and they are **read, never copied**. `tools/lib/plan.mjs` parses them on every build, so no page can show an order the plan has stopped stating, and nothing holds a second copy of the membership.

**There is no `wave:` or `milestone:` field on a registry entry.** It would put the plan's sequence into a hundred files that are edited for entirely different reasons, and the two would part company within a week. The queue is a fact about the plan, not about the component.

Two invariants, both mechanical:

- **Every entry is placed exactly once.** An id named by neither table is reported by `npm run validate:registry`.
- **Every name resolves.** An id named by either table that the registry does not hold fails the build rather than being skipped, because a checklist quietly one component short is a wrong answer nobody would catch.

---

## 9. Versioning

**One version line covers the system** — the contracts in `docs/components/registry/`, the canonical set in `tokens/`, and the Figma library that implements them. They cannot drift by design: a registry entry *is* that library's contract and holds its `figma.node_id`, so versioning them apart would track a difference that must not be allowed to exist. The number lives in `package.json`, and a git tag names it.

**`@stylos/ui` shares the system's number, in lockstep, until `1.0`.** The package's `0.2.0` implements the system's `0.2.0`; one number, one line. A separate schedule — the package carrying its own semver and declaring in one line which system version it implements — returns as an option to revisit at `1.0`.

**Semver is read against the contract, not against the code.**

| | |
| --- | --- |
| **Major** | a component is removed, or a documented property, value or state disappears |
| **Minor** | a component is added, or a property, value or state is added without changing what exists |
| **Patch** | appearance, tokens, prose, findings — any change that leaves the API where it was |

**Below `1.0` that table is a description, not a promise.** A major change may ship in a minor release; the only commitment is that the notes name it. A stability guarantee a solo project cannot honour is worth less than no guarantee at all, because it is believed once.

### What breaks a Figma instance

Figma has no semver, and a consumer cannot pin or install an earlier version of a library — an update is to the latest publish or nothing. Compatibility there is therefore not version negotiation but one question, asked of every change.

**Breaks instances:** deleting a component or component set; deleting a variant that instances use; deleting a property, or changing its type; moving a component to another file, which mints a new key and orphans every instance of it.

**Does not break instances:** renaming the component, whose key is stable; adding a property with a default, or adding values or variants; any change to appearance, tokens, layer structure or description.

That is what the table above means when the change is made in Figma rather than in a file.

### Where a version is written

| | |
| --- | --- |
| `package.json` | the number itself |
| a git tag | annotated, on the commit that is the release |
| `CHANGELOG.md` | the notes, with a `### Figma library` subsection recording the publish and what moved in it |

**`CHANGELOG.md` is the only source of notes.** The GitHub release body and the Figma publish description are copies of it, made at the moment of release and never edited afterwards.

**The Figma library carries no version of its own** (owner decision, 2026-11-03). It named its release in a `meta/version` variable, imported into `figma/library.yaml` and checked against `package.json`; that marker stopped being kept when Figma stopped being where tokens are authored, and the check, the import and the record were removed. A publish names its release in the publish description, which is copied from the notes.

**Owner-directed exception, 2026-10-17 — early `0.2.0` implementation release.**
The owner explicitly authorized GitHub merges and release execution by the agent,
with green engineering CI, while transferring all unfinished Stage 5 acceptance
to `0.3.0`; the proof and consumer stage formerly named `0.3.0` becomes `0.4.0`.
See `PLAN.md` §1 and [the acceptance hand-off](packages/ui/verification/0.3.0.md).
Root, UI and workshop versions move together to `0.2.0`; draft contracts remain
draft. Figma synchronization/publication verification is part of the deferred
acceptance: the generated export record truthfully remains at its last observed
`0.1.0`. Token checking warns only for that exact pair (strict mode fails); any
other mismatch fails as before. This temporary exception neither creates an
independent Figma version line nor establishes accessibility or visual parity.
Closed 2026-11-03: the Figma version marker and its check were retired by owner
decision, so the warning is gone and nothing is compared with Figma.

**The milestone list is not duplicated outside `PLAN.md` §9**, GitHub Milestones included. §8 says why.
