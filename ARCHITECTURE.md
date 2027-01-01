# Stylos — Architecture

How the system is put together: what lives where, which source is authoritative for what, how artifacts are produced, and where the chain currently breaks.

**This document is normative.** It describes the system as it actually is on the date below — not as it is intended to become. Anything that does not exist is listed as not existing. History belongs in [`CHANGELOG.md`](CHANGELOG.md) and in git; a rule's rationale belongs beside the rule, in the `Why:` its block carries; rules of the design language belong in [`docs/foundations/`](docs/foundations/README.md).

**Status:** Pre-alpha · private, owner-led · last verified 6 September 2026

The [target architecture for Stylos Studio](docs/studio.md) records the direction agreed on 2026-12-26. [The transition plan](PLAN.md#transition-to-stylos-studio) gives the order of work. As each part ships, its actual behaviour belongs here.

---

## 1. Sources of truth

Every domain has exactly one authoritative source. When two places disagree, the source below wins and the other is corrected.

| Domain | Source of truth | Location | How it changes |
| --- | --- | --- | --- |
| Variables, styles — the *values* | Figma | Figma cloud | by hand in the file |
| Components — the *contract* | YAML registry | `docs/components/registry/` | by hand, validated by `npm run validate:registry`, read with `npm run registry:view` |
| Components in Figma — one *implementation* of that contract | Figma | Figma cloud | by hand, or via skills through Figma Agent |
| The Figma library made by Stylos — Button, Button Icon, Button Inner, Label, Input Text, Select, Dropdown and Dropdown Item Default so far | *derived* | a Figma file of its own | `tools/lib/figma-library.mjs` writes its data and `tools/figma/apply.mts` draws it, inside the plugin of [`apps/figma-plugin/`](apps/figma-plugin/README.md), from the contracts, `tokens/` and the setting of a product; never by hand |
| Components in code — the other *implementation* (`@stylos/ui`) | Svelte and CSS sources | `packages/ui/src/` | by hand per SPEC 0009, slice by slice, except the eight in the next row; validated by `npm run ui:check` and `npm run lint:css` |
| Components made from their contract — Button, Button Icon, Button Inner, Label, Input Text, Select, Dropdown and Dropdown Item Default so far | *derived* | `packages/ui/src/components/` | `tools/build-components.mjs`, from the `look` block of the contract, as part of `npm run ui:generate`; never by hand, and `npm test` compares the files with the contracts. They are the same for every product |
| The look of a product including scale, densities, palette and bindings | a saved revision of a local project | `stylos.lock.json` in the product | `npx stylos pull` takes the published revision, and the build of the product makes `tokens.css` from it (§2.1) |
| Rules — the visual language, behaviour, patterns, content | Markdown | `docs/foundations/`, `docs/behavior/`, `docs/patterns/`, `docs/content/` | by hand, validated by `npm run validate:rules` |
| Figma-specific authoring conventions | Markdown | `figma/`, including naming, foundations, icons and component readiness | by hand, applied by Figma skills; not rules of the global design language |
| How a rule is written, identified and cited | Markdown | `docs/RULES.md` | by hand |
| Design principles — what a rule has to be consistent with | Markdown | `docs/principles.md` | by hand, validated by `npm run validate:rules` |
| Skill behaviour | Markdown sources | `skills/src/` | by hand, compiled to `skills/dist/` |
| System structure, and the architectural decisions behind it | this document | `ARCHITECTURE.md` | by hand |
| The queue — what is worked when | Markdown | `PLAN.md`, the waves and the queue | by hand, read by `tools/lib/plan.mjs`, never copied — see §8 |
| Canonical tokens | *derived* | `tokens/` | `tools/import-tokens.mjs`, from a Figma export plus `tokens/_naming.yaml` |
| Effect styles omitted by variable exports | Figma style record | `tokens/_styles.yaml` | recorded from Figma with style and variable IDs; checked by `tokens:check` |
| Figma-to-Stylos collection and mode naming | YAML | `tokens/_naming.yaml` | by hand, validated by `npm run tokens:check` |
| Special colour scale — the steps categorical roles take | YAML | `tokens/_special.yaml` | by hand, validated by `npm run tokens:check`; the roles are generated from it (FND-COLOR-14) |
| Density and the four levels of sizes — what a product may choose, and what Stylos holds | YAML | `tokens/_density.yaml` | by hand, validated by `npm run tokens:check`; the rows of sizes in `tokens.css` and in the Figma library that Stylos makes come from it. The components written by hand and the library that people draw do not use the rows yet. A component whose contract has a `look` block names its rows there |
| Icon preset — instance and default registrations | YAML | `assets/icons/manifest.yaml` | by hand; with the pinned font it reproduces every mark (FND-ICONS-14) |
| Compiled skill document | *derived* | `skills/dist/` | `tools/build-skills.mjs` |
| Published documentation | *derived* | `build/` | `tools/build-site.mjs`; uploaded by hand — see §4 |

**Values are authored where they are judged by eye; contracts are authored where they can bind more than one implementation.** Colours and dimensions are decided in Figma, so Figma holds them and `tokens/` imports them. A component's contract cannot be held by Figma, because Figma is one of the two things that must satisfy it — the Svelte package is the other, and neither can be authoritative over the other. A limitation of one tool would otherwise become a rule of the system. See [`docs/components/README.md`](docs/components/README.md).

**Amended 2026-12-24 — the look of a component lives in its contract, by the owner's decision.** The system will make the components of a product's version, in Figma and in code, so the sizes, parts and colours of a component need one place that both are made from. That place is the `look` block of the contract (STD-08). The block names rows and roles and holds no values, so one block serves every height, density and set of colours. Button, Button Icon, Button Inner, Label, Input Text, Select, Dropdown and Dropdown Item Default have this block so far. The others are still built by hand.

Contract completeness follows STD-04 and is independent of implementation links. Component readiness requires a complete contract and verified Figma representation under [STD-05](docs/components/STANDARD.md#std-05--readiness-includes-verification-of-the-implementation); a code implementation alone cannot establish `ready`, unless the component has nothing of its own to draw and its contract says so in `figma.not_drawn`. The local validator checks required data and recorded verification evidence. Live implementation review and the error-free state of published components belong to [figma/components.md](figma/components.md).

**Amended 2026-10-04 — spacing contract clarified with the owner's approval.** [Spacing](docs/foundations/spacing.md) defines the shared base and ratio names, the use of semantic gap roles for explicit spacing, their aliases to the primitive scale, and the boundary between authored spacing and distributed free space. Its named optical-correction exception follows PRN-01; token values remain in the canonical record.

**Amended 2026-10-05 — typography boundaries clarified with the owner's approval.** [Typography](docs/foundations/typography.md) owns the text role and paired-measure rules, shared typeface and weight roles, English defaults, system-level typeface replacement, optional Element/Object profiles and normal-width headings. Typography is Confirmed; historical heading-width metadata is retained in the imported record but does not enter the frontend projection. Changes to weight values belong to shared token styling, not local component overrides. Figma style representation is documented in [figma/typography.md](figma/typography.md); frontend text-style projection and font delivery belong to the [package guide](packages/ui/README.md#typography-exports).

Canonical public names belong to the registry and naming guide. The correspondence with design names and frontend identifiers is described in [naming.md](docs/foundations/naming.md#3-contract-and-implementation-names); the package documents its exact [name conversion](packages/ui/README.md#name-conversion).

**Amended 2026-10-06 — motion ownership agreed with the owner.** [Motion](docs/foundations/motion.md) is Confirmed: the system owns shared duration, easing and visual-delay parameters, while component contracts choose their treatment from recommended profiles. Numerical values are maintained and tuned in tokens. Shared spatial parameters can be introduced when recurring motion needs justify them. Timing owns behavioural waits and display lifetimes; Motion owns any additional delay within the visual transition. The registry guide owns the recording format and its open representation question.

Authoring values in Figma is current practice, not a permanent commitment; moving them into the repository is an open intention with no date.

**Amended 2026-12-24 — Stylos draws the library that it makes, by the owner's decision.** Before, the repository never wrote to Figma. Now there are two kinds of library, and each has one author:

- **The library that people draw**: the files listed in [`figma/README.md`](figma/README.md). The repository does not write to them. They are *checked against* the contract, not edited from the repository.
- **The library that Stylos makes** for a product's version: its variables, shadows and components. Only the generator writes it. Nobody edits it by hand, because the next run puts every difference right. A change is made in the contract or in `tokens/`.

The relationship stays **one-directional** in both: no file is edited by hand and written by the generator at the same time, so nothing has to be merged back. The test file for the second kind previously covered Button, Button Inner, Label, Input Text, Select, Dropdown and Dropdown Item Default. Step 4.3 adds Button Icon to generated library data and plugin tests. A person makes such a library with the plugin in [`apps/figma-plugin/`](apps/figma-plugin/README.md), which shows every change before it writes. It is in the Figma account of the owner, and nobody else has it yet. The first reasoning, decision 0001, is in git history (§5).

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
Divider joined on 2026-12-13 by owner decision (issue #99) as a primitive,
because a product was already drawing its own line between list rows.
Mark joined the same day (FND-ICONS-15): a product's own shape in an icon slot,
kept out of the icon set, with no Figma component.
Uploader joined the same day (issue #104): a native file input in a drop zone
that checks dropped and chosen files against one set of rules.
The owner approved Divider, Mark and Uploader as `ready` on 2026-12-15.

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

**Colors, the base colour editor, is a separate application — moved out
2026-12-14.** Colors edits Stylos's base colours, and since the owner's decision
of 2026-11-25 it is a standalone editor in which Stylos is one project. It lives
in [`arturtrifonov/colors`](https://github.com/arturtrifonov/colors) with its
server, its Figma plugin and its deployment at `https://colors.arturtrifonov.com`;
its plan and its design history are that repository's. This repository keeps the Stylos side of the contract.

**Owner decision of 2026-12-24, clarified 2026-12-26.** Studio will own one project
and revision history for colours, sizes and the other design settings. Colors supplies
the reference for [palette and semantic colour editing](docs/studio.md#colour-editing).
The [Stylos project and revision contract](docs/studio.md#project-and-revision-contract)
is independent of the standalone Colors storage and publication formats.
Until Studio exists, the two applications exchange data as follows.

- **The snapshot.** `tools/build-colors-data.mjs` projects `palette`, `color` and
  the special scale through `loadCanonical`, with semantic references, alpha and
  generated special roles, and a fingerprint of the source. Every site build
  publishes it at `colors/stylos.json`; Colors fetches it when it is built.
- **`@stylos/ui`.** CI keeps the built package on the `ui-package` branch, which
  Colors installs from git, pinned to a commit. Every product installs it the same way.
- **The way back.** A Colors draft — format `stylos-color-changes`, versions 1–3:
  palette values per theme, new rows and steps, LCH coordinates, role bindings
  per theme and steps of the authored special scale, each with the original it
  replaces — comes back through `npm run colors:review`. It reads the draft with
  Stylos's own copy of the format (`tools/lib/color-changes/`), refuses one made
  against another fingerprint, checks the proposed set through the canonical
  resolver and the CSS build, and with `--out` writes a preview (CSS, a token
  manifest, role impact, a proposed `_special.yaml`). It writes no canonical
  file: role and palette values return through Figma and `tokens:import`, and a
  person adopts the scale.

**Amended 2026-12-25 — a product takes its look from a project.** This is the plan that the
owner approved on 2026-12-23. The package is the same for every product, and the product
makes its own styles from the settings of its project:

```
project ──npx stylos pull──▶ stylos.lock.json ──the build of the product──▶ tokens.css
```

- **Two files in the product, both in git.** `stylos.json` holds the address and project ID.
  `stylos.lock.json` holds the published revision and its full configuration. So git shows who changed the look and when.
- **Only the command line goes to the network.** The build reads the file, so a product builds
  when the service is off. A new revision comes only when a person asks for it.
- **The generator is in the package**, built from the same sources as the publisher
  (`tools/build-ui-generator.mjs`), so the styles of a product and of Stylos come from the
  same code. `@stylos/ui/tokens.css` is one file with the tokens and the sizes. A plugin of
  Vite puts the styles of the product in its place, and other build tools are not supported.
- **The release has to be the same.** Names of rows can change between releases, so a revision
  is only for the release that it was published with. With another one `stylos pull` keeps the
  old revision, and the build stops and says what to update.
- **A product without a project** does not add the plugin and gets the styles of Stylos.

The trial product in [`apps/example`](apps/example/README.md) uses a temporary
Studio workspace and the packaged CLI. How to connect a product is in the
[package guide](packages/ui/README.md#connect-a-product-to-its-project).

**Amended 2026-12-26 — local project revisions.** The [local commands](tools/README.md#local-project-revisions)
implement the [project contract](docs/studio.md#project-and-revision-contract) on disk.
Stylos has its own draft and revision history. A new project takes a copy of the published
configuration and system build. Restore writes a draft based on the latest save. Publication
moves its pointer after generating the lock, CSS, Figma data and checksums.

The portable document has format `stylos-project-revision`, version 3. Its identity is
`(projectId, revision)`. The package and publisher check the exact release and
[build fingerprint](tools/lib/system.mjs) before generation. Each revision holds both
palette modes, optional source coordinates, tone choices, [semantic binding rules](#semantic-colours-and-modes),
opacity, focus, special scale, size scale, densities, corners and [family choices](#component-families).
The installed package also reads compatible version 1 and 2 revisions and the earlier numeric format 1 for products with compact settings.

The [Figma plugin](apps/figma-plugin/README.md) reads `stylos-figma-library` version 2.
For a project publication it records project ID, revision and build after a second comparison
finds no outstanding changes. A linked file rejects data from a different project.

#### Studio workspace boundary

**Steps 5.1 and 5.1.1.** [Studio](apps/studio/README.md) runs for one owner.
One Node.js process serves the Svelte 5 application and owns a
SQLite database. The [project model](tools/lib/project.mjs) and publication
writer are shared with the single-writer local commands. Bootstrap the built-in
Stylos project and its first verified publication once. Copy that publication
into an independent project with empty history. Preserve the exact build on
reopen. An incompatible build must leave existing data intact.

Store projects, drafts, immutable revisions and publications separately. Update
the draft only when its base revision, version and build still match. Resolve
the candidate with the same engine on both sides. Each browser editing session
serializes writes, tracks its last acknowledgement and keeps an IndexedDB
recovery copy until confirmed. A conflict requires an explicit choice.
Keep undo, redo, navigation and preview state local to the project session.
Use base size and Medium radius as the first two edits. See the
[workspace design](docs/studio.md#first-studio-project) and [delivery plan](PLAN.md#first-studio-project).

Keep the revision format independent of the store. A server-side draft version
protects concurrent autosaves even when two tabs share the same base revision.
It never enters the portable revision. A project has one draft across all
editors. The preview has its own presentation state and isolated styles.
Only a verified publication can change the revision offered to consumers.

#### Studio history and publication

**Step 5.5, agreed 2026-12-31.** One project has one autosaved Draft, a
linear history of immutable revisions and an independent sequence of
publication events. Published points to a verified saved revision.
Revision numbers are local to the project. Store the title on the first
line of the portable revision message and the optional description below.
Keep policy, view state and publication dates outside the lock file.

- Save after the server acknowledges the draft. Check project, version,
  base revision and build under the write lock. Save appends a record
  and advances the draft base. Save and publish leads to review of that
  specific record. A cancelled or failed publication leaves it available.
- Restore copies the selected inputs into Draft at the current tip. Offer
  to save pending work first in the same transaction. Keep the published
  pointer and current project policy. Republishing an older revision
  changes only distribution and appends an event, even on a return to a
  previously served revision. Reuse its immutable files after verification.
- History compares Draft and Published by default. Allow comparison of
  two saved revisions using one mounted example. Show changed inputs,
  resolved values and bindings, known component uses, partial coverage,
  and new and fixed contrast failures. Review compares the chosen revision
  against the actual publication and identifies draft edits left out.
- Prepare the registry recipes and icon outlines with the release. Both the
  packaged server and local Studio resolve the selected record with the
  pinned engine and render CSS and Figma using the shared adapters. Apply
  current AA and AAA policy to the whole candidate. Recheck the version
  and publication baseline at confirmation. Verify the lock, stylesheet,
  Figma data and manifest before committing the files' location, event and
  published pointer together. An unreferenced directory is never public.
  Serve downloads through the authenticated Studio API.

#### Live preview

**Step 5.2.** Studio and Storybook render the same [Svelte examples](apps/examples/Preview.svelte)
using the real UI library. Start on Team. Toolbar exercises grouped actions
and filters. Components compares available sizes and states. Keep an iframe
mounted across changes so styles stay inside the example and Select can
position its own Dropdown. Send updates only between the editor and its own
frame at the same origin. Update the mounted example when the size set changes.

Each project session owns the example inputs, scene, preview density, theme
and comparison target. These never enter the draft, recovery journal or undo
history. Show Published only for the project's own published revision. Resolve
its immutable inputs against the matching build and show them read-only
with the same example data. Switching back restores the current draft.
Revision management belongs to 5.5.

Coalesce slider events per frame and flush the last value on release. Cancel
pending work on escape, pointer cancellation or navigation. Resolve each
candidate once with the shared engine. Keep the last valid result visible
and report a failed calculation without committing it. Leave diagnostics
and server writes outside the pointer loop. Measure validation, stylesheet
replacement versus changed declarations and input-to-paint latency on Team,
including an open list. Check the preview against generated project CSS.

#### Studio geometry

**Step 5.3, agreed 2026-12-29.** [Foundations](docs/studio.md#foundations) and
Families share the same edit session. A change receives the last committed
configuration and returns a candidate for the engine. A drag replaces its own
candidate. Release commits once, cancel restores the starting configuration.
Recovery and conflict summaries include the geometry and family choices.
No new project format or per-component overrides are needed.

Read choices from the pinned release and display resolved pixels from the same
engine result that supplies the preview. Scale keeps Medium available and
filters the original ladder. Icon scale has three choices. Both omission
and explicit 100% use the same proportions.
Density keeps Regular available. Only changing availability edits the project.
The comparison rows and the preview toolbar share a local mode. If a revision
lacks that mode, show Regular for that revision. Spacing shows the shared
distances and their actual uses, including rounding.

Manual corners start with all five resolved steps even when a size is hidden.
Switching back to the automatic row uses the nearest supported Medium.
Show the project Round default alongside the families that follow it.
A family switch displays the effective boolean. Editing it pins the choice,
even if it later equals the project default. Reset removes the pin.
Only Input and Button offer Shadow, which controls normal elevation.
Keep the selected example and its data when navigating either section.
Include Tag in the shared Components example.

#### Studio colours

**Step 5.4, agreed 2026-12-29.** Open [Foundations → Colors](docs/studio.md#colour-editing) on **Palette**.
The three views share one draft, engine, undo history and component preview.
Selection, zoom, colour space and the preview mode belong to the editor.
Each command specifies the modes it writes. Switching the preview alone never
copies colours between modes.

1. **Palette** edits the numbered rows. A new brand row is available for
   assignment immediately. Creating it leaves the six tone choices intact.
   Preserve the [Colors gamut editor](docs/studio.md#colour-editing).
   Lightness, chroma and hue each have a full colour field with one
   directly draggable point and a numeric value per step. Recompute the
   other fields as a point moves. Keep out-of-gamut regions distinct.
   Studio owns the Svelte controls. Rendering and optional sRGB limits
   use the same test on the original coordinates before projection.
   The limit is a local editing preference. Toggling it leaves the draft
   intact and does not affect the generators.
2. **Semantic** exposes both dimensions, role and tone. Keep the six tone
   assignments and the individual uses and states in the same view.
   The current release defines one `text/disabled` token. Component
   contracts determine which states use it. Show the effective row and
   step, including Base on disabled surfaces. Resolve release defaults,
   explicit steps and fixed sources in the engine. A designer can simply
   choose a step without selecting a binding type.
3. **Special** edits shared templates across the numbered rows. Selecting
   one example exposes the scope of the change before applying it.

**Amended 2026-12-30, step 5.4.** Studio and the local sample render
the same [editor](apps/studio/src/colors/Editor.svelte). The workspace
owns the preview, theme, draft, history and autosave. Showing the example
replaces the sheet beside the inspector and keeps the current selection.
Published is read-only. The gamut fields retain their numeric strips and
direct manipulation. Limit to sRGB starts off. A drag stops at the first
edge of its connected range, separately for each step and mode. Numeric
entry can reach another valid range.

Preview a Colors change file against the release fingerprint and current
draft. Validate the entire result before accepting it as one undoable edit.
Keep other project edits. Reject unsupported modes and fields explicitly.
AA and AAA belong to the project. Save them under the same optimistic
version and SQLite transaction as the draft. Include them in recovery and
undo, keeping revision inputs and generated assets independent of policy.

Use the [semantic rules](#semantic-colours-and-modes) for every view.
Compute the selected contrast pair during editing. Keep the full diagnostic
pass and publication policy outside the drag loop.

#### Public site and private Studio

The [shared host](deploy/studio/README.md) serves one HTTPS origin,
`stylos.arturtrifonov.com`. Caddy redirects `/app` to `/app/` and passes
the entire subtree to Studio, including `/app/api/`, the preview, assets and
`/app/auth/callback`. The Node service authenticates the owner with Pocket ID,
checks the subject and protects every editor request. Product downloads use
[project tokens](#project-connections). The local command
continues to serve the editor at the root on loopback.

Other paths go to a separate static container with the public home page,
documentation, workshop and Colors snapshot. Strip cookies and authorization
headers before forwarding to that container. Deploy and roll back the two
packages independently. The public image has no Studio storage or credentials.
Both applications share browser origin and storage, so restrict public scripts
to trusted build output, including Storybook. A path alone provides no access
control. The public site serves no project files.

Build the application, engine inputs and verified initial publication together.
Keep deployment dependencies outside the engine fingerprint. Store SQLite and
immutable output directories together on a persistent volume outside the release.
Take a recoverable snapshot before updates. Check all drafts, the published
Stylos copy source and stored outputs before switching. UI builds may change
independently. A new engine identity requires an explicit upgrade even when
settings still validate. Leave the working deployment in place on mismatch.
Keep the previous bundle available for rollback. Never rewrite a publication
or reset a project to make a deployment succeed.

#### Project connections

**Step 6.1, 2026-12-31.** Connect issues independent read tokens for one
project. On the host, only the Pocket ID owner manages them. The local
workspace keeps its loopback boundary. Both require a bearer token even
when a browser session is present on a download request. Each token grants
access to all past and future publications of that project. Exclude draft
state, private history, project management and writes. Keep the public site
and its routing unchanged.

Store a digest of a random 256-bit secret in SQLite with a separate connection
ID, label, creation time and project ID. Show the secret once. Revocation
removes its entry. Access management leaves draft versions, undo, publication
events and build identity alone. Keep secrets out of addresses, locks, Figma
documents and repository files.

The [read protocol](apps/studio/README.md#connect) follows the Published
pointer for discovery only. Fetch the manifest once, then use its exact
project and revision to fetch immutable files. Serve the original bytes
after checking the entire publication against its record and checksums.
A publication or rollback between requests cannot mix two revisions.
Compatibility with the installed build remains a consumer check. A saved
revision without a successful publication has no product URL.

**Step 6.2, 2026-12-31.** Ship the CLI, Vite plugin and generator together
in `@stylos/ui`. Use a tested npm archive from this branch until release.
Keep the [product files](packages/ui/README.md#connect-a-product-to-its-project)
in git. Bind a local credential to the exact Connect URL outside the checkout.
Automation supplies its own token and trusted destination. Never follow redirects.

- `init` verifies Published before connecting. Reconnecting an existing checkout
  can replace a credential without silently changing the selected revision.
- `status` compares the local lock with Published without writing. Report exact
  installed and required builds and offer the same information as JSON.
- `pull` adopts Published or an explicitly numbered publication, including
  an earlier one. Check identity, version, build, lock bytes and the digest
  of locally generated CSS before atomically replacing the lock. A failure
  leaves the installed revision alone. Vite reads the lock offline.

Exclude command transport, prompts and reporting from the generator fingerprint.
Keep the generator, contracts and Vite integration in it. Bind the exact
unchanged generator inputs at this transition to their existing published
build ID once. Every other input digest identifies its own build. Consumers
still compare one exact ID. Verify CSS and Figma against the live publication
before accepting the transition.

#### Studio as a connected product

**Step 6.3, 2026-12-31.** The editor uses the same [product connection](#project-connections)
as an external frontend. Commit the hosted Stylos URL and the exact published
lock in `apps/studio`, initially r2. Build the editor with the UI package's
Vite plugin. Keep the token, network, running server and project database
out of the frontend build. Show the installed revision on Projects. The
editor needs S and M controls. Check those sizes on adoption in the editor
build, leaving other consumers and editable projects free to choose theirs.

Keep three lifecycles independent.

- The editor uses the selected revision until a deliberate pull, build and
  deployment. Use its semantic roles, spaces, corners, icon sizes and controls.
  Studio owns responsive panel layout, the palette canvases and data graphics.
- The preview receives the selected project's computed CSS in its own document.
  Draft, history, Published, density and theme changes stay there. Colour samples
  in editor tools reflect project data without applying it to the editor.
- A server's initial publication seeds an empty workspace. Existing projects,
  including the default project, keep their history and publication pointers.
  Another product using the same project chooses its own revision.

For an incompatible generator change, prepare a compatible publication from
the authoritative project history offline **before** building the editor.
Use the normal publication checks and ship generator and verified lock together.
Keep the [host preflight](deploy/studio/README.md) independent. Never invent
a replacement revision, rewrite a build ID or fall back to package defaults.

#### Installing a Figma library

**Amended 2027-01-01 for steps 6.4 and 6.5.** Distribute a single
self-contained Figma file for each installation. The generator keeps
foundations and component recipes separate. Both belong to one revision
and have one consumer in Figma today. Local bindings let a designer use
a duplicate immediately, without access to our team or an intermediate
library publication. Revisit a shared foundation file when independently
released libraries actually need it, for example web and native mobile.

The published revision of the developer account's `stylos` project supplies
the defaults for new projects and the permanent Figma original. A new
project copies that configuration once. Apply the same publication to
the original through the plugin, retaining the file URL and component IDs.
The original records its project, revision and generator build. A publication
does not update Figma automatically. Check the original against Published
before distributing it. The editor's own lock controls only the Studio UI.

Generate every main component through the tool. The existing hand-built
library is a visual reference. Keep the cover, guidance and example instances
outside generated content. Track the link and [verification](docs/studio.md#connect-a-figma-library)
separately from immutable project revisions. Community publication is explicit.

The source contains local variable collections, aliases, modes, effects,
component sets, nested instances and the private marks needed by the recipes.
Keep swap slots and their size bindings. Exclude an icon catalogue, public
icon assets and a dedicated icon page. No team library lookup, shared
device index or cross-file rebinding is needed.

Only a duplicate of the original may choose its own project. Detect a
duplicate by the new key on the local component collection. Ignore the
inherited project binding during this first choice. Retain the source
revision as provenance. A copy connected to `stylos` itself is still an
ordinary installation. Reject missing or ambiguous identities. Refresh copied IDs once by stable identity, including variants
omitted by the project. Verify local bindings and objects before recording
the destination and project revision. Later updates and rollbacks reuse
that file and its IDs. Keep instances and edits intact. Each installation
belongs to one project. Several copies can use the same project.
Publishing the library to a team and accepting changes in consumer files
are separate, explicit actions.

Keep the instance swap on the original icon node. Figma resets the mask flag
when swapping an instance, so use its transparent parent as the alpha mask
for a sibling rectangle inside the icon square. Bind it to the recipe colour
so changing the source icon preserves the component's state and theme.

Read only the manifest and numbered Figma file through Studio Connect.
Verify the release, generator build, project, revision and file checksum
before preview. Keep the token in memory for the request. The plugin
consumes the published file, so changing the installer leaves the generator
fingerprint unchanged. Recipes and Figma output remain generator inputs.

The [two-file experiment](docs/studio.md#figma-template-experiment)
confirmed that enabling a library leaves existing references intact.
Track cross-account verification separately from the automated checks.

#### End-to-end verification

**Step 6.5, agreed 2027-01-01.** Exercise one invitation form in a separate
project with two compatible revisions on one generator build. Published,
the product lock, the Figma library and a design using its instances
can advance independently. A newer publication is information. A different
project, wrong build or conflicting local identity is a reason to stop the update.
Read each installation's actual state. A successful download says nothing
about whether a designer accepted library updates.

Use the [same sequence](tools/studio/e2e/README.md) in automation and
native acceptance. Observe Draft B while A remains published. Publish B,
update the product first, then the Figma library. Republish A
without restoring the draft. Return Figma first, then the product. Compare
rendered geometry, colours and states against the resolved Figma bindings
at each installation's own revision. Verify instance identity, local edits,
an empty second comparison and a reproducible offline build.

CI runs the delivered plugin code against a model of the Plugin API.
Record native publishing, cross-account access and acceptance of library
updates in a separate Figma design independently of that result.

#### Project access for agents

**Boundary agreed 2027-01-01.** [Step 6.5](PLAN.md#first-connected-product)
checks that Studio, a frontend and a Figma design work together through
publication, independent updates and rollback. This flow has no dependency
on an agent, an agent catalogue or an MCP server.

The [two agent workflows](docs/studio.md#agents) are planned for step 9.
Authoring uses the same editable project settings, engine diagnostics,
preview and revision history as Studio. Consuming a library uses the API
of the installed release and the project's pinned revision. Keep both
workflows outside the engine. Connect tokens remain read-only and grant
no authority to edit a draft or publish a revision.

#### Shared calculations

**Agreed 2026-12-27.** The private TypeScript workspace [`@stylos/engine`](packages/engine/README.md)
is the calculation boundary for Studio, the publisher, the offline product build and agent queries.
Core owns the contracts, rules and assets. The release builder reads and checks those sources.
The engine accepts plain data and has no filesystem, network, Node, DOM, Svelte or Figma dependencies.

```text
Core sources → release builder → SystemDefinition ┐
                                                 ├─ Engine → ResolvedSystem
Studio draft or revision → ProjectConfiguration ──┘
```

- **SystemDefinition** describes the choices, constraints and rules of one exact release build.
  Its schema version is independent of the lock and Figma formats. Prepare it once per build.
- **ProjectConfiguration** contains the complete editable input. Project identity, history,
  storage, publication, undo and inspector selection stay with the caller.
- **ResolvedSystem** belongs to the caller. Reusing the engine for another draft must leave earlier
  results and inputs intact. Keep the references behind each calculated value so the editor and
  agents can trace a choice and find what depends on it. Start with explicit links and a reverse
  index. Measure editing performance before introducing incremental calculation.

CSS, Figma variables and component sets, catalogue entries and preview rendering are separate
consumers. A calculation that decides how both libraries look belongs in the engine. A CSS
selector, a Figma scope or the location of a file belongs to the corresponding adapter. Editing
operations such as a bulk hue change produce a new configuration before the next calculation.

**Implemented in step 2.1.** [The loader](tools/lib/engine-inputs.mjs) prepares a JSON definition
with the build identity, scale candidates, density modes, tone names and colour vocabulary.
The loader converts canonical token maps to plain records and supplies CSS metadata separately.
`createEngine(definition).resolve(configuration)` checks the choices, normalises their order
and preserves individual colour bindings. Compact settings and full revisions use this path.
The installed package carries the engine as JavaScript alongside its offline generator.

**Implemented in step 2.3.** The [geometry contract](tools/lib/geometry-contract.mjs)
combines release sizes, available distances, fonts, radii and component bindings
in the release definition. The installed package includes that JSON.
The [engine](packages/engine/src/geometry.mts) resolves the full ladder before
selecting the requested densities and sizes. Each density carries numeric rows, named
spacing steps, component targets and values, icon footprints and text insets.
The [shared size layout](tools/lib/size-layout.mjs) orders the modes and retains
the original spacing targets, including steps that happen to have the same value.

#### Output adapters

**Implemented in step 2.4.** Resolve one draft once. The result can cross a JSON
boundary before any output is requested. SystemDefinition version 5 adds
typography, radii, borders, dimensions, motion and effect definitions. This step kept project revisions at version 2. Changing a release definition still changes its build ID.

The [engine](packages/engine/src/foundations.mts) composes elevation layers in order
and resolves the focus halo from the chosen colours. For elevation 2 both libraries
receive two base layers and one primary layer. They retain the semantic colour
references so a change of theme also changes the shadow.

| Consumer | What it receives and does |
| --- | --- |
| [CSS](tools/lib/css-output.mjs) | Combine the result with release naming and provenance. Emit properties, theme selectors, size and density scopes and shadow strings. A translucent role uses the palette reference with `color-mix`. The same writer runs in memory in a browser and in the installed package. |
| [Figma](tools/lib/figma-library.mjs) | Combine the result with validated release recipes and icon drawings. Emit collections, modes, scopes, aliases, code syntax, effects and sets. Opaque roles keep their palette aliases. A role with opacity carries the resolved colour and alpha in each mode. |
| [Preview](packages/engine/src/preview.mts) | Read values, references, layers and the height matrix directly. When a preview needs actual components, use the generated CSS in memory with the release components. |

The adapters can run independently. A preview of values requires neither library.
Figma uses the shared property naming rule for Dev Mode without generating CSS.
The existing plugin applies the library data to a file. Publishing, file sync and
component behaviour remain separate from this calculation.

#### Queries and diagnostics

**Step 2.5, 2026-12-27.** The [engine](packages/engine/README.md#queries-and-diagnostics)
builds an in-memory index on request for a resolved snapshot of its own release build.
The index belongs to the reader. Queries require no CSS, Figma data or registry access.
Neither the index nor its reports enter a project revision or either library.

- `inspect` returns the value, binding and immediate sources of an address.
  `trace` follows sources upstream. `dependents` follows the reverse links.
  Each traversal includes each address once and retains the links between them.
- Colour addresses include the mode. An inherited role depends on both the tone and
  the selected palette cell. Pinning that cell removes the tone dependency immediately,
  even if the displayed colour stays identical. Generated roles retain the template.
- Geometry addresses include the active density and, where applicable, size.
  A table cell can take a spacing step directly. A button can take a row that selects
  a different step for each size. Equal distances never establish a link.
- Component coverage is partial. Report the colour uses known through contrast
  contracts separately from the geometry families with declared bindings.
  An empty result gives no authority to remove a token.
- `compare` compares two results from the same build. Distinguish changed values,
  changed bindings, additions and removals, and changes in diagnostic evidence.
  A reachable consumer can keep its value after rounding. Inspect both snapshots
  to catch a reference that disappeared.
- `diagnose` locates broken links, cycles, colour gamut, geometric constraints,
  contrast and missing context. Link evidence to traceable addresses.
  Keep the [contrast policy](#contrast-and-diagnostics) separate from the measurements.
  Invalid inputs still fail resolution. A removed check or missing background never
  establishes a fix. Geometry checks require an explicit constraint.

#### Cross-environment checks and editing cost

**Step 2.6, 2026-12-27.** Run the [same scenarios](tools/engine/scenarios.mjs) in
Node.js, a real headless browser and the JavaScript generator in an isolated installation
of the UI package. Each environment resolves all three example revisions and replays
the edits locally. Compare the resolved system, references, preview, queries, diagnostics
and stylesheet at each checkpoint. Check Figma projections at the Node boundary.
Keep independent expected values for representative decisions so a common regression
across all three environments also fails.

Final values, bindings, check outcomes and CSS must match exactly. Only intermediate
RGB, LCH and unrounded ratios may differ by up to 1e-12 in absolute terms.
Measure hue in turns for this comparison (3.6e-10 degrees).
Never use this allowance to choose a palette step, round a size or decide a check.
Report the environment, checkpoint and first differing path. Correctness gates CI.

Measure warmed edits separately from release loading. A slider move updates the selected
pair and preview. Run wider diagnostics and dependency inspection when needed, compare
snapshots at the end of the gesture, and validate the full revision on publication.
Record median and P95 on the standard project and at five and ten times the semantic
roles and component cases. Timings are observations on a named machine. A timing
change alone never fails CI. See the [measurements and decisions](tools/engine/README.md).

#### Colour calculations

The [colour work](PLAN.md#colour-calculations) lives in the same engine. Studio takes the
palette layout, sliders, tone controls and immediate contrast feedback from Colors. The
editor and agents use the same operations. A saved revision must work without the editor.

| Responsibility | Decision |
| --- | --- |
| **Color Math** | Convert HEX and sRGB to and from OKLCH and CIELCH. Keep the authored point when reducing chroma for display. Composite layers in sRGB and calculate relative luminance from linear channels. |
| **Palette** | Edit a cell, a hue, a step, a selection or the whole palette in the chosen modes. A curve updates the affected values in one edit. Store those values and their coordinates. The curve and selection belong to the editor. |
| **Semantics** | Resolve tone defaults, individual role bindings, special scale templates and the focus halo. Keep the path from each role to its palette step. A template change reaches every generated hue. |
| **Modes** | Resolve light and dark independently. A binding follows its tone until explicitly overridden in that mode. Resetting it restores the current default. |
| **Analysis** | Inspect any pair, semantic pairs and the states described by available component contracts. Use the actual resolved colours and opacity on the declared background. Report the mode, state, references and measured ratio. |

**Implemented in 2.2.1.** [Color Math](packages/engine/src/colors/math.mts) uses lightness
from 0 to 100 in both spaces and hue in degrees. Project HEX values remain six-digit sRGB.
The engine checks each saved HEX against its optional original coordinates. An out-of-gamut
point is valid when its preview agrees. Editing resumes from the original point.
Opacity stays separate. Two half-opaque layers give a layer with 75% opacity. Analysis
needs the background beneath it before it can report a contrast ratio.

##### Palette edits

**Step 2.2.2.** Studio and agents send the engine one edit against a configuration. The
engine reads all sources from that starting point, validates the complete result and
returns a new configuration, the changed cells and warnings. Any error cancels the edit.
Each preview during a drag starts from the same configuration. Studio commits the last
preview as one undo action. The engine keeps no selection, history or links between cells.

- A cell is a palette path in one mode. Select paths, rows, a range within rows,
  steps across rows or all numbered colours. Choose light, dark or both. Each mode
  uses its own values. Black and white require explicit paths.
- Set a colour or set, shift, multiply or copy one channel in OKLCH or CIELCH.
  Copying lightness across step 700 keeps each colour's own chroma and hue. Read
  authored coordinates before HEX, including when changing spaces. A direct HEX edit
  clears the old coordinates. Fitting to sRGB discards only out-of-gamut points.
- A curve sets a channel or adds offsets to it at numeric steps. Interpolate linearly
  between control points, taking the short arc for absolute hue. Leave cells beyond
  the endpoints untouched. Store the resulting colours, never the control points.
- Relative edits wrap hue and report where lightness or chroma reached a channel
  limit. Reject invalid absolute values. If an original point exceeds the target
  space's coordinate limits, report the cell and stop before losing precision.
- Duplicate a numbered row with its coordinates or insert a step between neighbours
  in every numbered row. Both operations cover both modes. Reset selected cells from
  the release or a supplied earlier configuration. A missing source cancels the reset.
  Deletion and renaming await dependency checks for semantic references.

##### Semantic colours and modes

**Step 2.2.3.** The [release contract](tools/lib/semantic-contract.mjs) assigns each authored
role to Base, Primary, Info, Success, Warning, Danger or a fixed source. It supplies explicit
slots for copying steps across tones. The release builder includes these rules and the
recorded focus colour in SystemDefinition version 2. The [engine](packages/engine/src/colors/semantics.mts)
resolves them once per configuration. CSS and Figma use the same paths and per-mode opacity.

Base starts on Slate. It controls neutral surfaces, text, borders, secondary backgrounds
and disabled surfaces across all tones and special families. The page background and
black shadows retain their mono sources. Changing a tone can affect one or both modes.

| Saved choice | After changing Primary from Indigo to Teal |
| --- | --- |
| Inherit the default step 700 | Teal 700 |
| Keep step 600 on the role's tone | Teal 600 |
| Pin Indigo 700, even when it matches the default | Indigo 700 |

Reset follows the current default in the selected modes. Group shifts follow the ordered
steps, including inserted steps. Lighter moves toward smaller numbers in light mode and
larger ones in dark mode. Shifts and copies skip explicit choices by default and report
the skipped cells. A missing step cancels the entire operation. Copy reads the matching
slots of the source tone once. It creates no permanent link between tones.

Special roles use one template per use and state. Each numbered hue receives its own
family. Disabled templates follow Base by default. Shadow and focus opacity can vary by
mode. Focus follows Primary 900 in light and 800 in dark. Its inherited colour keeps
the recorded Figma value while the original source is unchanged. An explicit step takes
the palette value directly.

Version 1 recorded only final paths. [Migration](tools/README.md#local-project-revisions)
reconstructs the defaults from the saved tones and assumes inheritance where paths match.
Other paths stay fixed, including changes within the same hue. The report lists both sets.
Upgrade only the draft, validate it against the target build and save a new revision.
Reading or publishing a saved revision still requires the pinned build.

##### Contrast and diagnostics

**Step 2.2.4.** The [release builder](tools/lib/contrast-contract.mjs) compiles semantic
pairs and component uses from the same looks, exceptions and size rows used for rendering.
The release definition carries pairs with text row references. Contrast uses
the resolved font size for each chosen density and size. This replaces the
precomputed font table from version 3. This step kept the portable revision at version 2.

The [engine](packages/engine/src/colors/contrast.mts) resolves both sides in one mode.
Composite the surface over any known backdrop and the foreground over that result.
If the surface is still translucent, report missing context. A transparent option inside
a known list can use its panel colour. The same standalone option may need a backdrop.

Each result traces the roles, bindings, palette references, opacity, mode and affected
component states. Group sizes by the applicable text threshold. Compare the raw ratio
before rounding. Link each check to its [accessibility source](docs/foundations/accessibility.md).
Text uses [AA](https://www.w3.org/TR/WCAG22/#contrast-minimum) and
[AAA](https://www.w3.org/TR/WCAG22/#contrast-enhanced). Meaningful icons and focus rings
use [non-text AA](https://www.w3.org/TR/WCAG22/#non-text-contrast). Boundaries and halos
that may supplement another cue can prompt review. Disabled controls are informational.

The [project](tools/lib/project.mjs) independently sets AA and AAA to `off`, `warn` or
`block`. Defaults are `warn` and `off`. Evaluate both levels wherever applicable, then
emit one notice per use with the strongest enabled action. Only a definite failure can
block publication. Apply the current policy to the whole selected revision, including
existing failures. Saving, previewing and comparing remain available. Neither the policy
nor the diagnostics enter the lock, CSS or Figma data. Passing these checks alone cannot
establish WCAG conformance.

#### Base sizes and spacing

**Decision of 2026-12-29 for Studio 5.3.** For a short, finite scale whose
individual values matter visually, design every useful choice and check the
complete table. Start with multiples of 8 px, use 4 px and then 2 px where
the smaller sizes need finer distinctions. Calculations help design and
check these rows. The release owns the final values. This keeps choices
distinct even when rounding a percentage would collapse them.

SystemDefinition v10 carries the [Object sizes](tools/experiments/size-steps.md)
from `system.scale.objects` in the [release record](tokens/_density.yaml).
The project chooses Regular M (`scale.anchor`) and a Small or Large size
step (`scale.sizeStep`, default `large`). Each pair
selects seven final pixel values. Density shifts a five-size window over
that row. Filtering sizes preserves the original positions. Use the selected
Object value directly, including above 64 px. Compute levels, icons and text
from it using their own rounding rules. Spacing keeps its own scale.
Studio, CSS and Figma consume the same resolved rows.

**Decision of 2026-12-27 for step 2.3.** A project controls base size and spacing.
Object, Element and Primitive are size levels. Height, width and a square footprint
are uses of a base size. The release owns the proportions between levels.

Use one ordered [spacing scale](tools/experiments/spacing.md) for padding, gaps and
both axes. One project offset moves all explicit distances. A component contract
can bind a centred row, list the steps by size with repeats, or reference one
step directly. Direct references follow density and spacing while ignoring size.
This keeps mixed-size table rows aligned. No extra padding tiers or spacing
variant axes belong on an instance. Resolve nested alignments from a common
edge after rounding. Keep optical corrections and distributed space separate.

**Amended 2026-12-28 after the Studio preview.** The
[engine](packages/engine/src/spacing.mts) fits the release scale to the
anchor. Size and density select the source distance. Apply
`configuration.scale.spacing` to that distance in steps of 5%, from −3 to
+3 (85% to 115%). Zero and omission preserve the source. Round once to the
nearest pixel, ties up, with a 1 px minimum. Always start from the fitted
distance. Adjacent settings can coincide for small gaps. The source reference
stays fixed. At Regular M with a 40 px base, Button sides run from 17 through
23 px in single pixels. A missing source fails resolution.

The optional `configuration.scale.sizes` selects distinct release names.
Medium is required and remains the default. Omission exposes all five.
Compute the full ladder, then use the original indices of the selected
sizes in release order for both measurements and spacing references.
S, M and L keep their dimensions even when Compact S uses the height of
Regular XS. A project may also expose just M or leave gaps in the selection.

Preview, contrast checks, inspection, CSS size selectors and generated Figma
modes and variants share this selection. The component query rejects a disabled
size when given a resolved project. The shared Svelte package retains its
release-wide prop types. On Figma updates, keep retired modes and variants
for existing instances. Restoring a size reuses their IDs. Revision 3 keeps
the optional inputs and pins the exact build that interprets them.

#### Icon proportions

**Step 2.3 decision, 2026-12-27.** The project has one icon scale. The
system owns two proportions for primary icons, one per level. Multiply the
resolved Object base size by the level share and the project scale. Round
only the final value to the nearest allowed positive even size, preferring
the larger on a tie. Neither share depends on a rounded child size.

| Icon level | Starting share | At Object 40 px and 100% | Examples |
| --- | ---: | ---: | --- |
| Object | 55% | 22 px | Button icon, Select arrow |
| Element | 45% | 18 px | Tag icon, slot chosen by Select for its clear action |

Icon is a Primitive. There is no general icon slot inside a Primitive.
A component chooses the level for each slot. A service mark may use the
Element icon size. An icon's purpose alone does not determine its level.

[Button Inner](docs/components/registry/button-inner.yaml) takes its footprint
from its parent. It has no size run of its own. Select supplies the resolved
clear slot. Button Inner fills it without another scale or rounding pass.
Another parent can supply a different measurement. Optical adjustments and
hit areas remain separate from the icon calculation.

The optional project field `configuration.scale.iconScale` accepts 90, 100
or 110 percent. Omission means 100%. **Decision of 2026-12-29.** Use earlier
measurements to calibrate defaults unless a design decision changes them.
The old Object icons looked too large. The 55% share deliberately reduces
them. The Element height remains independent at 64%.
A 40 px object gives 20/16, 22/18 or 24/20 px respectively. The [playground](tools/experiments/icons.md)
compares the selected scale with 100%. At Compact XS, 90%
can yield an 8 px mark. Check legibility and the effect on content-sized
menus in the preview. Neither setting adds an instance property.

The build identity still pins a revision. Loading history leaves old records
unchanged. Size windows and the proposed shared edge for Select and its
dropdown remain [playground studies](tools/experiments/README.md).

#### Corner radii

**Step 3, amended in 4.1 on 2026-12-27.** The
[corner contract](tools/lib/geometry-contract.mjs) uses optional `configuration.corners`. A draft can omit it to keep Medium
at 6 px, the release row 2 / 4 / 6 / 8 / 10 and Round off. The pinned build
still identifies the exact rules. The component API and plugin format stay unchanged.

The [engine](packages/engine/src/corners.mts) resolves one row for the project.
Choose an integer Medium from 0 through 12 or supply all five radii in XS to XL
order. Manual values are finite, nonnegative and nondecreasing. Ties are useful.
Rows 0, 1 and 2 give every step the same value. Zero and Round remain separate
tokens at 0 and 1000 px even when other values coincide.

Use [FND-EFFECTS-06](docs/foundations/effects.md#fnd-effects-06--choose-a-radius-by-component-role)
for the starting step. The component contract has the final say. Dropdown
takes Medium and its items take Small. Neither follows the field that opens the
list. No step depends on a parent's radius, children, padding or border.

| Contract | Effect of the project Round default |
| --- | --- |
| Scale only | Dropdown and Dropdown Item Default keep their steps. |
| Family choice | Button, Input and Tag inherit the switch. An explicit `scale` or `round` survives toggling. `inherit` restores the link. |
| Always round | Button Inner and Badge keep the intrinsic Round token at every setting. |

Round for Button and Input uses half the resolved single-line Object height.
Derive it **after** the height snaps to the size ladder. At Medium the default
Compact, Regular and Spacious heights are 32, 40 and 48 px, giving radii of
16, 20 and 24 px. A Regular Medium Text Area stretched to 200 px still takes
20 px. Its content height never enters the formula. Tag keeps its existing
fixed bands and uses the intrinsic pill token for Round.

Both adapters expose `object/round` and `element/round` independently of the
current family choices. A custom component can follow the base geometry or
bind to `input/radius` to follow the Input family. Figma switches precomputed
values through size and density modes. Arbitrary frame resizing cannot change
those values. CSS rebinds the family variables in each size and density scope.

Keep native keyboard outlines. For a Figma outline the engine adds the offset
to the Button radius and subtracts the stroke width from the item radius,
clamping at zero. A rounded 40 px Button has a 22 px outline radius. The
plugin keeps the same focus variables through switches. Fields retain the
existing focus halo.

#### Component families

**Step 4.1, 2026-12-27.** A project can brand the system at two levels.
System settings establish the defaults. A family can change only the choices
its release contract offers. Component anatomy, behaviour and restrictions
belong to Stylos. A project has no third level of per-component overrides.
Instance properties continue to express local content, state and intent.

The [release compiler](tools/lib/family-contract.mjs) assigns each registry
ID to exactly one nonempty family. A missing `family` means a singleton
keyed by the component ID. A second member can join it without changing
the first ID. Families have no parents. A family sets styling policy.
[Measurement groups](tools/lib/version.mjs) can remain separate, as for
Button and Button Icon, or share rows, as for Input Text and Select. A composition edge such as Select
using Button Inner never passes family settings to the child.

| Family | Members in the first settings contract | Options |
| --- | --- | --- |
| Input | Input Text, Select, Input Search, Text Area | Corners and suppression of the normal shadow |
| Button | Button, Button Icon | Corners and suppression of the normal shadow |
| Tag | Tag, Tag Interactive | Corners |

Button Inner has its own family. Turning shadows back on restores each
treatment's normal behaviour, including the absence of elevation on Ghost
and disabled buttons. Focus remains available.

The system definition carries the membership index, allowed settings and
[portable state models](packages/engine/src/families.mts). The registry ID
identifies a component across display renames. Property and part keys are
stable within that component. A variant ID encodes the component ID and
sorted pairs of axis IDs and resolved value IDs. Instance switches and
display names never enter the key. Treat a change of key as a migration.

Resolve one requested combination on demand. State priority comes from
the family. A disabled or read-only field suppresses validation, the arrow
and clearing. Clearing also needs a filled value and the switch enabled.
Disabled buttons suppress the focus part. Optional content slots describe
availability, independent of whether the caller supplied content.

The first four models cover Input Text, Select, Button and Button Icon.
Other entries expose membership only. Family settings already feed CSS and
Figma variables. Input Text and Select share field decisions. Button and
Button Icon share action treatments. Browser focus, forms and events stay on the
web. Figma owns layout, properties and node creation. The original drawing's node IDs stay outside the model.

**Step 4.4, 2026-12-28.** The Figma adapter emits `stylos-figma-library` v2.
A page uses the registry ID. A set adds its fixed choices (such as the Base
treatment of Button). A variant adds all remaining axis/value pairs, sorted
as in the engine. A layer belongs to its parent, a property to its set.
Labels and axis order can change without changing these keys. A different
axis schema or an incompatible part needs a migration.

The plugin stores the correspondence in private plugin data in each
generated file. A node records its Stylos key and local ID. Collections
retain mode IDs and sets retain the unique suffixes of property names.
These mappings stay out of revisions. A v1 file can adopt unique matches
by old name, kind and parent on its first update. Preview the links and
check for conflicts again before writing. A copied key, an ambiguous match
or an incompatible type stops the update. Rename and move existing layers
in place. Preserve objects omitted from a revision and report them for
review. Deleting a main component by hand can already have broken its
instances. Creating a replacement cannot restore those links.

Verify the result before recording the project, revision and build. A
repeat comparison must have no pending writes. The local instance check
covers text, visibility and swaps. A published library and a separate
consumer file belong to step 6.

**Step 4.2, 2026-12-27.** The [Input look](docs/components/families/input.yaml)
owns Label, its spacing and the field's dimensions, type, icons, radius step,
elevation, validation marks, colour roles and exceptions. The registry combines
this with each member's part order and dependencies before validation.
The [field compiler](tools/lib/input-contract.mjs) supplies the border width,
state decisions and visibility conditions to the release, CSS and Svelte
recipes, Figma sets and contrast checks. Components need no engine at runtime.

Availability, interaction, validation and content are independent. Disabled
wins over read only, focus, hover and rest, in that order. The first two
suppress validation without changing the requested result. An editable
field has four results including off. Each colour channel takes its last
matching rule. For example, focusing an error changes the border to Primary
while the Danger mark and Label error remain. Warning also reaches Label.
Success shows its mark alone. Focus replaces elevation even when Input
shadows are off. Input Search and Text Area share the family settings now
and keep their own implementations until step 7.

In the field, leading icon and suffix are optional. A value displaces the
placeholder. Hiding placeholder text preserves the space. Input Text adds
an optional trailing icon. Select shows its arrow when editable and adds
Button Inner only for a filled field with clearing enabled. The open list
keeps the trigger visually focused. Dropdown remains independent. The web
adapter handles forms, keyboard, content measurement and list behaviour.
Figma combines fourteen legal state and validation pairs with each enabled size
and two content states, giving 140 variants per member at five sizes. Optional content
and clearing stay instance properties. Density travels through variables.

**Step 4.3, 2026-12-28.** The [Button look](docs/components/families/button.yaml)
owns Object height, Object icon size, Medium corners, Base, Outline and Ghost
treatments, including their colour exceptions and elevation. The
[button compiler](tools/lib/button-contract.mjs) resolves each treatment,
tone and interaction once for use by the engine, recipes and contrast checks.
Disabled wins over active, hover and rest. Keyboard focus can coexist with
any enabled state. The same outside ring follows both shapes, even when
normal shadows are off. Ghost has no elevation and gains a fill only on
hover or press. A disabled button has neither elevation nor focus.

Button fits its single label, padding and optional edge icons. Button Icon
centres one icon in a square whose width and height follow the same Object
row. Only edge icons use optical overhang. Both use `object/icon`.
At Regular Medium the default 100% gives 22 px for both. The components keep separate measurement groups.
Button Inner still follows its parent slot.

Keep the native button API and form behaviour. Button Icon takes an action
name for its accessible label and matching web tooltip. Evaluate the glyph
as non-text and Button's label as text. A transparent Ghost requires its
surrounding surface for a contrast result. Below 24 px in height, report
a warning to check target spacing in context. Figma creates three sets per
member, with five tones, the selected sizes and four interaction states per set.
Focus and icon swaps remain instance properties. Density uses variables.

Revision 3 replaces component corner overrides with `configuration.families`.
[Migrate](tools/README.md#family-settings) only a working copy. Agreeing pins
move together. A pin and inheritance have different intent even if they look
identical. On conflict require an explicit choice for that family before
writing the draft. Existing publications stay on their original builds.

### 2.2 Components

The code package separates DOM behaviour in `packages/ui/src/behaviors/` from
Svelte wrappers and component CSS. Tooltip uses Zag.js's vanilla adapter for
hover, focus, dismissal and floating placement; its wrapper supplies the trigger
and lifecycle, while CSS uses shared Motion tokens for visibility transitions.
Button's base, outline and ghost variants use native buttons for activation, keyboard focus, disabled and form behaviour. The treatments share one markup definition, geometry and local-state Motion in the made `button.css`; the contract names the colour roles, border and shadow of each. The unified registry records web integration properties; the event property kind generates the onclick callback alongside the other props. The package guide records the integration contract and verification limits.

**Amended 2026-12-28 — Button Icon.** One ButtonIcon API maps base, outline and
ghost to three Figma sets. The [family recipe](#component-families) generates
its stylesheet and Svelte component. The consumer supplies a decorative
icon snippet and an action name. The component shows the name as a tooltip
and retains native form integration.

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

`npm run build` renders the whole set into `build/` — the front page, the guideline set, the registry view, one page per component, and `assets/` beside them — and it is the command that produces an uploadable tree; `npm run build:publish` additionally builds the Storybook workshop and copies it in at `build/storybook/`, which is the tree the site (SPEC 0011) is published from. The front page presents the system as designed and derives every mark of what exists — the Planned badges, the counts, the charts, the Storybook link — from the repository at build time, so it is never edited to match reality. `npm run registry:view` renders the registry view alone as one self-contained HTML file, where relations are links rather than files to open, and every row links to that component's page. `npm run components:view` writes those pages — one per entry under `build/components/`, the contract laid out to be read rather than parsed. It is also the one place the two records meet: a contract records dimensions as token names, and the page resolves them against `tokens/` at build time and shows the value with the name, so the scale stays legible without a number ever being copied into a contract. The pages are also the token set's first consumer in the other direction: colour, radius, the type scale and both families are resolved from `tokens/` by `tools/lib/theme.mjs` on every build and emitted as custom properties, so no Stylos value is transcribed into a stylesheet. That is a theme, not the CSS build of [`PLAN.md`](PLAN.md) Stage 5 — the pages are hand-written HTML and use no Stylos component. Two flags are derived at build time and never authored: `documented` (the contract carries a summary, a purpose, a `use_when` and a description on every property) and `linked` (a Figma node is recorded). Neither output is committed — both are cheap to rebuild and would put a diff the size of the whole registry into every registry change.

**Sizing contract amendment — 2026-10-04.** Each recorded sizing model declares `hug`, `fixed` or `fill` and an external adjustment permission per axis. The type explains how a dimension is determined; fixed dimensions may change through public `size` choices or a supported consumer-chosen value. Its `intent` explains supported overrides and relationships between dimensions. The validator requires these fields, and component pages show width and height permissions separately. Figma sizing representation and inspection conventions live in [`figma/sizing.md`](figma/sizing.md), while [`docs/foundations/sizing.md`](docs/foundations/sizing.md) owns the system contract.

An entry carries a `figma:` block naming the file and node it is implemented by, with a `last_verified` date. Readiness requires it, or a recorded reason why there is nothing to draw ([STD-05](docs/components/STANDARD.md)); contract completeness does not. The address records the representation independently of how much contract data has been written.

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
| `packages/ui/dist/generator/` — the part of the generator that writes `tokens.css`, for the build of a product | `tools/lib/revision.mjs` and its imports including the compiled engine, `tokens/*.yaml` | `tools/build-ui-generator.mjs` | no — derived, rebuilt on demand |
| `packages/ui/src/components/{button,button-inner,label,input-text,select,dropdown,dropdown-item-default}/` | the `look` blocks of `docs/components/registry/*.yaml` | `tools/build-ui-components.mjs` | yes — generated, never hand-edited; `props.ts` is not |
| `packages/ui/src/components/*/props.ts` | `docs/components/registry/*.yaml` | `tools/build-ui-types.mjs` | no — derived, rebuilt on demand |
| `packages/ui/dist/icons/<name>.{js,d.ts,svg}`, `packages/ui/src/components/icon/icons.ts` — every mark of the icon preset, and the registered ones | `assets/icons/manifest.yaml` and the `material-symbols` font pinned by `package-lock.json` | `tools/build-ui-icons.mjs` | no — derived, rebuilt on demand |
| `apps/workshop/stories/generated/` | `docs/components/registry/*.yaml` | `tools/build-ui-stories.mjs` | no — derived, rebuilt on demand |
| `packages/ui/dist/package/` | `packages/ui/src/` | `svelte-package` | no — derived, rebuilt on demand |
| `build/generated/` — the components made from their contracts, `tokens.css` for the setting of a product, and `figma-library.json`, the data of the Figma library | the `look` blocks of `docs/components/registry/*.yaml`, `tokens/`, `assets/icons/manifest.yaml` | `tools/build-components.mjs` | no — derived, rebuilt on demand |
| `build/figma-plugin/` — Figma plugin and browser preview | `apps/figma-plugin/`, `tools/figma/`, the generator and release | `tools/build-figma-plugin.mjs` | no — derived, rebuilt on demand |
| `apps/workshop/storybook-static/` — the workshop | registry-generated stories and authored compositions | Storybook | no — derived, rebuilt on demand |
| `build/colors/stylos.json` — the Stylos snapshot Colors reads | canonical palette/color and special scale | every `npm run build` | no — derived, rebuilt on demand |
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

- **Automatic documentation deployment.** The site is a derived view of the Markdown in git. The owner chooses when to deploy it. `npm run site:package` builds the [shared host](deploy/studio/README.md) version with Storybook and a link to Studio. `npm run build:publish` keeps the standalone static version (SPEC 0011).
- **Per-component contracts.** The standard, the schema, the validator and the page generator exist; most entries still carry the inventory record only. How many is derived — `documented` in the registry view — rather than restated here.

---

## 5. Known breaks

Ordered by cost of leaving them.

1. **The token record is stale by default.** The import mechanism exists; the habit does not. Neither a script nor a person can rely on `tokens/` reflecting the live Figma file.
2. **Most contracts are still not exercised by a real build.** *Narrowed 2026-09-06 — the line used to read "nothing is validated by a real build", and that stopped being true when `@stylos/ui` landed:* `npm run ui:check` now generates the token CSS, the props types and the stories from the record and type-checks the built components against them, so the tokens and the implemented contracts are exercised on every run. What remains of the break is coverage: the implemented subset is derived from component directories and the registry. Inventory entries outside it still describe components that no package build has exercised.

3. **The retired specs and decision records left content with nothing carrying it.** `docs/specs/` and `docs/decisions/` were deleted on 2026-09-10 — sixteen work orders and two decision records, four of the specs still open at the time. Most citations of them were provenance ("built by SPEC 0008") and read as well without the link. Some were not. `tools/README.md` cites SPEC 0010 §2.2 for the independent CSS export, SPEC 0012 for the emitted icon shape and SPEC 0001 for the token pipeline's reasoning. Those sections are in git history and nowhere in the tree, so a reader who needs one has to know it was deleted before they can find it.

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
- **A Figma library has one author.** The library that people draw is never written to from this repository, and the library that Stylos makes is never edited by hand (§1).
- **A CSS or platform feature may be relied on once it is [Baseline Widely available](https://web.dev/baseline)** — supported across the core browser set, and stable there for the period Baseline defines. This is deliberately not a list of browsers. Baseline can be checked mechanically, because `web-features` data answers "is X widely available" with a lookup rather than a judgement call. It is also maintained by someone else: a version list written here ("last 2 versions of…") would be stale within a quarter, and nobody would re-check it on a schedule. It is stricter than the scope needs, because Baseline's browser set includes mobile browsers and Stylos is desktop-only; that is accepted, and the exception covers it. **A feature below the floor may be used where the code states which feature it is, why it is used, and what happens in a browser without it** — a `@supports` fallback, or a degradation that loses polish but not function. An exception nobody wrote down is a bug. This is a constraint on the build and not a rule of the design language, which is why it carries no rule ID: that a browser supports a feature is never a reason for a design to use it, and the only power the floor has over a design is to rule out what cannot be built.
- **`master` is the release line, reached only by pull request.** Nothing is committed to it directly and nothing is merged into it locally: work branches from `master`, goes up as a draft with `gh pr create --draft`, passes CI, and lands by squash-merge on GitHub. On the owner's word that it is ready, an agent session asks Codex for a review, settles its findings and merges ([`CLAUDE.md`](CLAUDE.md), added 2026-11-16). The git hooks in `.githooks/` and the shared `.claude/settings.json` enforce this locally; branch protection enforces it on the server. Built by SPEC 0008.
- **Stylos from the contract gathers on the branch `stylos-from-contract`** (owner, 2026-12-24). It is too large for one pull request, so small ones go to that branch, each with its own review, and `master` does not get the work in parts. The owner decides when and how the branch goes to `master`. The steps are in [`CLAUDE.md`](CLAUDE.md).
- **A pull request is not a release.** A release is a decision, taken when the work [`PLAN.md`](PLAN.md) names for the next release is done, or when one of the three versioned things — a registry contract's `api`, the `tokens/` set, the published Figma library (§9) — changed in a way that has to be named and handed to a consumer. Everything else accumulates under `## [Unreleased]` in `CHANGELOG.md` until a release carries it out, and bumps no version.
- **Definition of done for a pull request:** `npm test`, `npm run validate:registry`, `npm run validate:rules`, `npm run validate:skills` and `npm run tokens:check` all pass; every document describing a capability the PR changes is corrected in the same PR; a `## [Unreleased]` line is added when the change is worth a release note; generated output changes only by rebuilding its source.

---

## 8. The queue: milestones, releases, waves

Three words for three different things. "Where are we" is unanswerable when they are used interchangeably, which is how the Airtable batch numbers came to be read as a plan.

**A milestone is a decision about distribution.** `0.1`, `alpha`, `beta`, `1.0`. `0.1` opens the decision that the Figma library is published and can be built against; its checklist is the waves of `PLAN.md`, which is why it is the one milestone the queue there does not list. The list under it is the checklist that decision waits on: everything in it done and the decision is open; anything missing and it is not. A milestone is deliberately **not a size budget** — putting more into one moves the decision later, it does not make the milestone wrong, so including something is cheap and leaving it out is not. Every registry entry carries exactly one, and `Parked` is a real value: work no decision waits on.

**A release is a tag.** A number, chosen in `CHANGELOG.md` at the moment it is cut. How many releases fall between two milestones, and which number a milestone ships under, is not decided in advance and is written nowhere until it happens.

**A wave is a unit of work** — a few components that end in something that renders, small enough to close. Waves are numbered continuously across the whole road and never restart inside a milestone. They exist only where the horizon is close enough to cut them, so an entry with a milestone and no wave is unsequenced work, not a gap.

**Both tables live in [`PLAN.md`](PLAN.md) and nowhere else** — the waves and the queue of milestones — and they are **read, never copied**. `tools/lib/plan.mjs` parses them on every build, so no page can show an order the plan has stopped stating, and nothing holds a second copy of the membership.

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

**Does not break instances:** renaming the component, whose key is stable; adding a property with a default, or adding values or variants; changes to appearance, tokens or description. Replacing layers can lose overrides even when the main component still exists.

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
to `0.3.0`; the proof and consumer stage formerly named `0.3.0` becomes `0.4.0`
(cancelled by the owner on 2026-12-15).
See [the acceptance hand-off](packages/ui/verification/0.3.0.md).
Root, UI and workshop versions move together to `0.2.0`; draft contracts remain
draft. Figma synchronization/publication verification is part of the deferred
acceptance: the generated export record truthfully remains at its last observed
`0.1.0`. Token checking warns only for that exact pair (strict mode fails); any
other mismatch fails as before. This temporary exception neither creates an
independent Figma version line nor establishes accessibility or visual parity.
Closed 2026-11-03: the Figma version marker and its check were retired by owner
decision, so the warning is gone and nothing is compared with Figma.

**The milestone list is not duplicated outside `PLAN.md`**, GitHub Milestones included. §8 says why.
