# tools/

Only scripts required to build or validate project artifacts. **Kept small and dependency-free** — a dependency is added only when a script genuinely cannot do its job without one, because every one of them is a thing to track, update and be broken by — add a dependency only when a script genuinely can't do its job without one.

## Local project revisions

Run from the repository root after installing dependencies. Use a fresh directory for each project.
The local commands assume a single writer. Keep work you need outside the disposable build directory.

```bash
npm run project -- init .local/stylos
npm run project -- save .local/stylos "Standard look"
npm run project -- publish .local/stylos
npm run project -- copy .local/acme .local/stylos acme "Acme"
npm run project -- save .local/acme "Starting point"
# Edit .local/acme/draft.json, for example set configuration.scale.anchor to 34.
npm run project -- save .local/acme "Smaller controls"
npm run project -- publish .local/acme 2
npm run project -- restore .local/acme 1
```

Only edit `draft.json`. The project owns its history in `project.json`. Copy takes the source's
published settings once. Save checks the draft's project ID and base revision. Restore replaces
any unsaved edits with the selected revision. Saving after the example appends revision 3 to
revision 2 and leaves revision 2 published. Publish with no number selects the latest save.

Publication writes `published/<number>/` locally. Its manifest records the system build,
both format versions and SHA-256 checksums for the lock, CSS and Figma data. Repeating a
publication checks the existing files. A failed generation or comparison leaves the pointer
unchanged. No files are sent to Figma or a remote service.

Regenerate component sources, CSS and the Figma library for a compatible lock with

```bash
npm run components:generate -- --revision apps/example/stylos.lock.json --out build/from-revision
```

Only `--out` can accompany `--revision`. The [example](../apps/example/README.md) exercises
the installed package. The [project model](lib/project.mjs) handles history and
[the revision reader](lib/revision.mjs) checks the portable document. Its
`resolveConfiguration` result supplies preview styles. Revisions from version 2 onward keep the
[binding choices](../ARCHITECTURE.md#semantic-colours-and-modes) in each mode.

For a version 1 draft from the same Stylos release, run `npm run project -- migrate <directory>`.
The command upgrades only `draft.json` to the current build. It reports the paths assumed
to inherit and those kept fixed. An old manual choice equal to its default is indistinguishable
from an inherited choice. Review the report and pin any exceptions before saving. To start
from a saved version 1 revision, restore it into the draft first. Existing history and
published files stay on their original builds.

### Scale and density

In a project draft, set `configuration.scale.spacing` to an integer from −3
to +3. Each step is 5% of the distance at zero for that size and density.
Padding and gaps round to whole pixels after scaling. The minimum is 1 px.
Use `configuration.scale.sizes` to expose a subset of `extra small`, `small`,
`medium`, `large` and `extra large`. Include `medium` exactly once and omit
any other sizes independently. Omit the field for all five sizes.
The optional `configuration.scale.iconScale` accepts 90, 100 or 110 percent.
The default 100% uses Object and Element icons at 55% and 45% of the
resolved object size. Omitting the field has the same effect.
These settings belong to a revision and survive save, restore and publication.

To generate a compact example directly, use
`npm run components:generate -- --sizes small,medium,large --spacing=-2 --icon-scale 100 --out build/compact`.
For a negative shift, keep the equals sign. With `--revision`, use the values
stored in the revision. See the [interactive comparison](experiments/README.md).

### Corner radii

In `draft.json` set `configuration.corners.scale` to an integer Medium from
0 to 12, or supply five finite nonnegative radii in nondecreasing XS to XL
order. Equal values are allowed. The default Medium is 6 px.
`configuration.corners.round` defaults to false.

### Family settings

Revision 3 stores the following optional choices in `configuration.families`.
The only editable levels are the project and the family.

| Family ID | Corners | Shadow |
| --- | --- | --- |
| `Input` | `inherit`, `scale` or `round` | `inherit` or `off` |
| `Button` | `inherit`, `scale` or `round` | `inherit` or `off` |
| `Tag` | `inherit`, `scale` or `round` | — |

For rounded fields, set `configuration.families.Input.corners` to `"round"`.
Input Text, Select, Input Search and Text Area follow the same Object size.
Dropdown and its items keep their normal steps. Choose `"scale"` to keep a
family on its ordinary step even if project Round is enabled. Omission and
`"inherit"` follow the project. Set `configuration.families.Button.shadow`
to `"off"` to remove normal shadows from both button types. Set
`configuration.families.Input.shadow` to `"off"` for all four fields.
Focus and the Dropdown shadow remain visible.

Run `npm run project -- migrate .local/acme` on an older draft from the same
release. Matching version 2 component choices become a single family choice.
If Input Text and Select differ, the command lists the conflict and leaves
the files unchanged. To choose Round for both, rerun with
`npm run project -- migrate .local/acme Input=round`. Include `Button=scale`
on the same command if Button and Button Icon also disagree and you want
their normal step. Only supply decisions for conflicting families. Inspect
the draft before saving. Restoring and upgrading a draft preserves old
revisions and the publication pointer.

### Contrast policy

```bash
npm run project -- contrast .local/acme block warn
npm run --silent project -- analyze .local/acme
npm run --silent project -- analyze .local/acme 2 1
```

The two arguments set AA and AAA in that order. Each accepts `off`, `warn` or `block`.
New projects and projects with no saved policy start with `warn off`. Use `off block`
to require AAA text contrast alone. Use `block block` to cover AA checks for non-text
uses as well. Settings live in `project.json` and can change between publications.

Analyze prints JSON for the draft or the specified revision. The optional second number
selects a comparison revision. By default compare against the publication from the same
build, if available. The report retains all readings, including silent levels. Publish
checks the entire saved revision before writing files. Warnings appear on stderr. A
blocking failure keeps the last publication and the saved revision available.

## Checking the shared engine

After `npm run ui:generate` and `npm run ui:build`, run `npm run engine:check`.
This compares Node, headless Chrome and the installed generator and checks the Figma data.
Use `npm run engine:bench` on an idle machine to write `build/engine-benchmark.json`.
See the [scenarios, browser setup and measurements](engine/README.md).

## Preparing a release for repeated calculations

`loadSystemInputs(root)` in [engine-inputs.mjs](lib/engine-inputs.mjs) reads the release and
prepares the portable definition, its engine and CSS metadata. Reload these inputs when the build changes.
Resolve each draft once with `inputs.engine.resolve(configuration)`. The three consumers can run in any order.

- [`previewOf(system)`](../packages/engine/src/preview.mts) gives values and the height matrix directly.
- [`renderProjectCss(system, inputs.cssMetadata)`](lib/css-output.mjs) returns a stylesheet in memory.
  A browser only needs the resolved data and metadata as JSON.
- [`prepareFigma(root, entries, icons)`](lib/figma-library.mjs) validates the release recipes.
  Reuse its result with `renderFigma(system, prepared)` for each draft.

[`resolvePrepared(inputs, configuration)`](lib/setting.mjs) also provides the existing `css` and
`contrastResults` properties on demand. The installed offline generator requires no Figma recipes.

For [queries and diagnostics](../packages/engine/README.md#queries-and-diagnostics), pass
the result to `inputs.engine.queries(system)`. The reader also accepts resolved revisions
from the same build. Its comparison uses both snapshots directly and never requests CSS.

## `build-colors-data.mjs` and `review-color-changes.mjs`

`build-colors-data.mjs` projects the canonical palette, semantic bindings and
generated special family through `lib/tokens.mjs` into the snapshot that
[Colors](https://github.com/arturtrifonov/colors) reads as the Stylos project.
The SHA-256 fingerprint covers both values and canonical source records. Every
site build writes it to `build/colors/stylos.json`, the address Colors fetches
it from.

`npm run colors:review -- <file>` validates a draft downloaded from Colors
against the current source, checks LCH/HEX agreement, validates the complete
proposed set through the CSS builder and prints its diff and affected-role counts.
With `--out <preview-directory>` it writes review.txt, impact.json, tokens.css,
tokens.json and draft.json for trying the result in a consumer, and a proposed
`_special.yaml` when the draft changes the scale. It writes no canonical token
file. The reader in `lib/color-changes/` handles the `stylos-color-changes` format.
The [engine](../packages/engine/README.md) checks its colour projections using the
[Huetone conversions](../packages/engine/src/colors/vendor/LICENSE.huetone).

## `package-ui-branch.mjs`

Lays out the built `@stylos/ui` as a package root. CI commits it to the
`ui-package` branch on every master push, which Colors installs from git.

## `build-ui-components.mjs` and `build-ui-generator.mjs`

Two steps of `npm run ui:generate` that put what this repository makes into the package:

- **`build-ui-components.mjs`** writes the components that are made from their contracts to
  `packages/ui/src/components/`. They are kept in git, because the package, the site and the
  workshop read them as they read the others. Nobody edits them there: `npm test` compares
  them with what the contracts give.
- **`build-ui-generator.mjs`** packages `lib/revision.mjs`, its imports, the build ID and `tokens/`
  under `packages/ui/dist/generator/`. It compiles the TypeScript engine and rewrites its
  relative imports to JavaScript for the installed package.
  A product makes its own `tokens.css` with it, on its own machine and without a server. A
  file that imports an npm package stops the build, because a product does not have it.

## `check-product.mjs`

After `npm run ui:build`, use `npm run product:pack` for a standalone archive
under `build/`. The check builds this archive itself, unpacks it into the
[trial product](../apps/example/README.md) and exercises init, status,
pull, rollback, revoked access and offline builds against temporary Studio.
Pull requests into `stylos-from-contract` provide the tested archive as
the `stylos-ui` CI artifact.

```bash
npm run ui:build && npm run product:check
```

## Studio end-to-end check

Run [`npm run studio:e2e`](studio/e2e/README.md) to compare the packed
product with the Studio preview in Chrome and the plugin's Figma bindings.
The same guide covers acceptance in a separate Figma document.

## `build-skills.mjs`

Compiles `skills/src/*/SKILL.md` into `skills/dist/stylos-figma-agent.md`, in the order declared by `skills/targets/figma-agent.md`. No dependencies — plain Node, run via:

```bash
npm run build:skills       # write skills/dist/stylos-figma-agent.md
npm run validate:skills    # fail if dist/ is missing or stale relative to src/
```

Fails loudly (not silently) if: the include order references a skill directory that doesn't exist, or a skill's `SKILL.md` is missing YAML frontmatter or a `name`/`version`.

## `import-component-registry.mjs` and `lint-registry.mjs`

`import-component-registry.mjs` converts an Airtable component-registry CSV export into one YAML file per component under `docs/components/registry/`. It's a one-time-per-refresh bootstrap tool, not a sync — see [docs/components/registry/README.md](../docs/components/registry/README.md) for why hand-editing YAML directly is the expected long-term workflow rather than re-running this against Airtable repeatedly.

`lint-registry.mjs` validates the generated (or hand-edited) YAML on two levels. The registry as a whole: every `children`/`parents` reference resolves to a real component `id`, ids are unique, each file sits at the path its `id` implies, and every `level` is one of the five confirmed values. And each contract, for the fields it carries: statuses, property kinds, accessibility statuses, sizing axes and line-height families inside their vocabularies; a default among its property's values; a `do_not_use_when` alternative that exists; a variant count matching the product; a controlled group that is adjacent; a sizing run matching the size property value for value; every dimension and type measure in that run written as a token name rather than a number, and resolving against `tokens/`; a value with a finding and a reason for shipping it. **An absent contract is reported rather than fabricated** — most entries carry no contract at all. Once a sizing model is recorded, its axes and per-axis adjustment permissions are required; an incomplete model fails validation. See SPEC 0003 §3.

```bash
npm run import:registry     # regenerate docs/components/registry/*.yaml from the stored CSV (overwrites hand edits)
npm run validate:registry   # check the registry and every contract in it against itself
```

Contract completeness follows STD-04 through the same required-data check used by the site. A `ready` entry additionally needs a Figma address and valid verification date under STD-05, or a reason in `figma.not_drawn` when the component has nothing to draw. A unified contract maps every visual variant to an authored set through `figma.sources`; validation checks coverage, order, unique representations and verification for each source. Component pages link all sources. Live existence, freshness and the state of published components are reviewed, not inferred from a local validation pass.

Supported `size` choices are recorded in the public API; per-axis adjustment flags describe external dimension overrides. A fixed axis can support preset choices, a consumer-chosen value, or both. The sizing vocabulary and required fields are defined in [Sizing](../docs/foundations/sizing.md). Component pages display width and height adjustment permissions separately.

## `validate-rules.mjs`

Validates the guideline documents — `docs/RULES.md`, `docs/principles.md`, the four guideline directories and `docs/components/STANDARD.md` — against the grammar in [`docs/RULES.md`](../docs/RULES.md).

```bash
npm run validate:rules   # also runs inside npm test
```

**Fails** on: an ID that does not match the grammar or does not follow the file it is in; one ID on two rules; a rule block whose statement opens with no level, or that carries no `Why:`; an ID cited in `docs/`, `skills/src/`, `packages/ui/src/` or `tools/` that no rule carries; a guideline file with no header or a status outside *Yet to fill · Draft · Partial · Confirmed*; a directory `README.md` whose table disagrees with a file or omits one.

**Reports** — exit 0, because they are judgements: the file and rule counts per directory, a *Confirmed* file carrying no rule block, and how many of a document's rules name no `Checked by:` — counted per file rather than listed per rule, since review is a legitimate check and the count is the only part worth seeing on every run.

A citation is an ID written as bare text. One inside a fenced block or a code span is a specimen — that is what lets `RULES.md` print an example rule block — and fixtures are skipped entirely: those in `tests/rules/` and those written inline in a `*.test.mjs`, since a fixture citing nothing is the fixture working. Built by SPEC 0013 §5.

## `build-site.mjs` — the publishable tree

```bash
npm run build       # → build/
```

The one command that produces something uploadable. It writes the home page, the registry view and all 101 component pages, and copies `assets/` in beside them; the three renderers stay runnable on their own for the edit loop, but only this one carries the fonts, so only its output is complete.

It calls the renderers rather than spawning them — one process, one read of `tokens/` and of the registry, and an error that stops the build instead of leaving half a tree behind. It clears `build/` first, so a page belonging to a component that has since been renamed cannot survive into a publish.

### `dev-site.mjs` — local preview

`npm run dev` builds the site and serves it at `http://127.0.0.1:4173/`.
Documentation, tokens, assets, Figma metadata and renderer edits trigger a rebuild
and reload the browser tab. The server serves only `build/`, binds to loopback,
and needs no dependencies. Set `PORT` to use a different port; Ctrl+C stops it.

## `build-home.mjs`

The front door, and deliberately a placeholder: a wordmark, one sentence about what Stylos is, three counts derived from the registry, and a door into each of the two views. It exists so the published tree opens on something other than a 101-row table, and it is the first thing a real documentation surface replaces.

It also draws the core set wave by wave: one bar per wave of [`PLAN.md`](../PLAN.md), the track proportional to how many components are in that wave and the filled part to how many are ready. The count and the percent are written beside every bar, because the bar is the second cue and never the only one. Which components a wave is made of is not written here: the bar is the shape of the work, and the registry view is where you filter to a wave and read its members.

It used to draw one bar per `import.batch`; that was Airtable's sequencing from the day of the import, which is history and not the queue — and a chart is the strongest way there is of saying something *is* the queue (SPEC 0004 §3.4).

### `lib/plan.mjs`

Reads the two tables in `PLAN.md`: the waves, and the queue of milestones. The vocabulary — what a milestone is, how it differs from a release and from a wave — is [`ARCHITECTURE.md`](../ARCHITECTURE.md) §8. Both the home page and the registry view read them through here, so neither holds a copy and neither can claim an order the plan has stopped stating.

**They are two axes, not two values of one.** Every entry has a milestone; only the milestone being worked has been cut into waves, so most entries have no wave and a blank there means unsequenced, not missing. The registry view gives each its own column and its own facet, and the home page charts both — waves with tracks scaled to their size, milestones all full width, because a milestone is a checklist rather than a quantity of work. `0.1` is the one place the tables meet: the waves *are* its checklist, so the queue does not list its members again and `milestoneById` supplies it.

A milestone-table header the parser does not recognise throws, naming the stale header if it finds one. Reading a rename as "there are no milestones" would empty a facet, a column and a chart at once, and every one of them would look deliberate.

The Entries column is prose written to be read, so two forms are accepted: a full id, and the family shorthand `Radio Input / Label / Text`, where the first part is a full id and each part after it is joined to that entry's `family`. A full id is tried first, so `Table / TD Text` reads as itself — the two use the same punctuation and only the registry can tell them apart. **A token that resolves to nothing throws**: a wave quietly one component short is a wrong percentage nobody would ever catch.

There is deliberately no `wave:` field on the registry entry. It would put the plan's sequence into a hundred files that are edited for entirely different reasons, and the two would part company inside a week.

`plannedIds` is the union of both tables, and `npm run validate:registry` reports any entry outside it. That is what makes the plan's claim to place every entry exactly once checkable rather than asserted.

`assets/column.png` is optional. When it is absent the page is built without it and the build says so once.

## `build-guidelines-view.mjs`

```bash
npm run guidelines:view            # → build/guidelines.html and build/guidelines/
```

The other half of what the site publishes. The registry view renders the inventory — 114 component contracts — and this renders the language those are instances of: one index over the whole guideline set, and a page per document.

**Every file is rendered, `Yet to fill` included.** A file with a scope and no rules says a decision belongs there and has not been made. A page showing only written files would answer "what is decided" and lose "what is left", which is most of what the set currently is. The index leads with the tally — rules, rules with a check, files written, files yet to fill — because readiness is what the page is read for.

The status sits at the far right of each index row and document header, separate from rule counts, including on narrow screens. Guideline pages use the shared theme's Georama and JetBrains Mono font stacks.

**Every rule gets a URL, and every citation becomes a link.** The grammar of `docs/RULES.md` exists so a contract, a skill or a test can cite `FND-COLOR-08` and have `validate:rules` fail the citation if it stops resolving. Until this existed the citation resolved only for a reader with the repository open. Each rule is an anchor on its document's page, and an ID written as bare text anywhere in the set is rewritten into a link to it — never one inside a code span, which is a specimen rather than a citation, and never one inside a tag.

It reads the set through `lib/guidelines.mjs`, which reads through `validate-rules.mjs` rather than beside it: that module already knows which files are guideline files and how a rule block comes apart, and a second reader of the same grammar is a second answer waiting to disagree with the first.

Links are rewritten on the way out. A guideline is written to be read in a repository, so it links to `theming.md` and to `tokens/_naming.yaml`; the first becomes the other document's page, the second becomes the file on GitHub when `package.json` records a repository, and is left alone when it does not. A link that resolves to nothing is worse than no link, and stripping them would quietly delete half the reasoning.

`lib/markdown.mjs` renders the subset the documents use — paragraphs, tables, lists, fences, headings, and four inline forms. It is not a Markdown implementation: the input is written to one grammar, so the subset is closed, and a parser dependency is the kind that arrives with a hundred files to render eleven. Rule cards show MUST, SHOULD, MAY and RETIRED as tags aligned to the right of their headers, including on narrow screens. Lists, tables and labelled notes keep their source order. Reasoning sits in a native `Why` disclosure at the bottom of each card, closed by default and operable by keyboard. The pages carry no script.

## `build-registry-view.mjs` and `build-component-page.mjs`

The two readable views over the same data, both generated from `docs/components/registry/` and neither committed.

```bash
npm run registry:view       # build/registry.html — the filterable index over every entry
npm run components:view     # build/components/ — one page per component, plus an index
```

Self-contained by construction: CSS, script and data are inlined, nothing is fetched at build time or at open time, and the files are opened from disk over `file://` where a sibling `fetch` would be blocked. Links between pages are relative, so the tree can be copied anywhere. The only absolute URLs in either output are the Figma links built from the entries themselves and the SVG namespace on the inlined wordmark, and a test enforces that.

The one thing not inlined is the fonts: four woff2 subsets under `build/assets/fonts/`, one shared copy for the whole tree, because 101 pages × 116 KB of base64 is a 12 MB output for four files. They are still local — nothing is fetched over the network, which is what the constraint was for. A page copied out of the tree on its own loses them and falls back to the system stack.

`build-component-page.mjs` renders the contract as it is: sections whose fields are absent are omitted rather than filled with "not specified", and an entry with no contract says so once and then shows the inventory record it does carry. Every place a rendered sample belongs gets a **preview slot** — a placeholder at the dimensions `sizing_model` says the real render will take. Filling those means exporting from Figma, which is separate work; `previewSlot` is the one function that changes when it happens.

**Token names are resolved, not printed.** `sizing_model` carries addresses into `tokens/` — `box: "size/s-2_000"`, `line_height: "line height/string/0_750"` — and the page shows the resolved value with the name beneath it. A table of bare names is unreadable; a table of bare numbers loses the scale. `lib/sizing.mjs` holds the field-to-collection map, because `size/s-2_000` is a dimension and `size/0_750` is a font measure and only the field name says which. The join happens on every build and nothing is copied into the contract.

It also holds the composer for a component's Figma description, which is derived from `summary`, `use_when` and `do_not_use_when` rather than authored ([form](../docs/components/registry/README.md#the-figma-description-is-derived-never-authored)). The library that Stylos makes for Figma takes its descriptions from it.

Both are deliberately dependency-free — the CSV parser and the YAML reader are small and purpose-built rather than pulling in a real CSV/YAML library, per the "keep tools/ small" rule below. If the registry schema grows meaningfully more complex, that trade-off should be revisited rather than the regexes stretched further.

## The token pipeline

Turns a Figma variable export into a canonical, self-verifying record. Built to SPEC 0001, which also carries the reasoning.

```bash
npm run tokens:import -- --collection radius ~/Downloads/"Mode 1.tokens.json"
npm run tokens:check               # verify tokens/ against itself
npm run tokens:check -- --strict   # also fail on warnings
npm run tokens:css                 # project tokens/ onto CSS custom properties
npm run tokens:report              # render current values as Markdown, to stdout
npm run version:report             # every density setting as Markdown, to stdout
npm test
```

`import-tokens.mjs` reads the files you hand it and writes `tokens/<collection>.yaml`. **The exported files are never committed** — they are input, read once and discarded; `tokens/` is the record. It also **never searches for its input**: you name the collection you are updating, and the name must be one declared in `tokens/_naming.yaml`, which is the whitelist. Run it with no arguments to list them.

Figma names each file after its **mode**, not its collection, so a full refresh downloads five files called `Mode 1.tokens.json` and three called `Value.tokens.json`. Filenames are therefore ignored entirely: the mode is read from inside the document, and the variable ids are checked against those already in `tokens/`, so a file handed to the wrong collection is refused with the name of the collection it really belongs to. A collection with several modes (`palette`, `color`) must be imported whole — one mode alone would leave the other at a different moment in time.

`check-tokens.mjs` verifies the canonical set **against itself**, needing no Figma export: every reference resolves, none loop, and a role referencing a different token per mode is declared in `_naming.yaml`. A bound token stores no value, so there is no stored copy to disagree with anything.

**A withdrawal is named, not noticed.** An import that removes a token from a collection already in `tokens/` refuses, lists what disappeared, and prints the `--withdraw <collection/token>` flags to re-run with — one per token, and a `--withdraw` for a token that is *not* disappearing fails too, because a stale acknowledgement would cover the next real one. Each withdrawal is recorded in `tokens/_history.yaml` beside the import that carried it. This lives here rather than in the CSS build because this is where a token actually disappears: `tokens/*.yaml` is committed and is the record, while the CSS is a build result with no baseline to compare a run against (SPEC 0007 §6).

`build-css.mjs` projects the canonical set onto CSS custom properties in `packages/ui/dist/tokens.css`, with `tokens.json` recording which canonical token each name came from. Built to SPEC 0007. Neither file is committed. The release loader checks `tokens/*.yaml` and combines them with the geometry contract. The default project supplies both files in one pass.

Two things in it are authored rather than read: the font fallback stacks and the shadow composition. Shadow styles are not exported from Figma; the build composes the six stacks from the parameters in `effect`, following the [shadow scale](../docs/foundations/effects.md#the-shadow-scale). Figma collection and export conventions are documented in [figma/foundations.md](../figma/foundations.md). One claim is checked rather than authored — a role with a `special` segment names the hue group it must land in, so `text/special/violet` bound to indigo fails the build naming both (FND-COLOR-08); a disabled special surface is the exception and drops its hue. Every other role is named for what it paints and may be bound to any step, so there is nothing about it to check.

The special roles themselves are generated, not read from `tokens/color.yaml`. `lib/special-colors.mjs` expands the authored scale in `tokens/_special.yaml` for every palette hue group except `mono` (FND-COLOR-14), and `lib/tokens.mjs` adds the result to `color` whenever the canonical set is loaded — so the CSS build, the theme, the report and the registry all see one set of roles. `tokens.json` marks each generated property with `generated: "tokens/_special.yaml"`. `check-tokens.mjs` validates the scale against the palette and fails a special role recorded in `tokens/color.yaml`; `import-tokens.mjs` drops the special variables from a `color` export, warns where Figma's copy differs from the generated family, and counts a generated role as surviving the import rather than as withdrawn.

*Until 2026-09-15 this stage also synthesised a layer of `--stylos-slot-*` properties, five names × thirteen steps, and enforced that every non-`special` role reached one of five hue groups. Both are gone: no rule of the design language says a role belongs to one of five groups, nothing consumed the properties, and the check failed a colour decision that broke nothing.*

`tokens-report.mjs` renders `tokens/*.yaml` as Markdown. This is why no foundation document transcribes a token value — a copied value is wrong at the next tweak in Figma.

The authored `tokens/_surface-motion.yaml` supplements the exported collections
with explicit per-level profiles under FND-MOTION-19. `build-css.mjs` projects
existing gap-token aliases and recorded scales without level arithmetic;
`check-tokens.mjs` validates every level from 0 through 6 and its references.
`tokens-report.mjs` includes the current values
when reporting Motion. The generated manifest records this authored provenance
rather than claiming that these properties were imported from Figma.

## `version-report.mjs` — every density setting

Shows the ladder that each setting in `tokens/_density.yaml` gives, which steps each
density takes, the steps, rows and component properties of the four levels of sizes, and
whether every contract still holds there.
It also changes one value at a time and shows where it breaks, which is why some values
are settings and the others are held by Stylos. It writes no file, and no build reads
its result.

```bash
npm run -s version:report > density.md
```

`lib/version.mjs` holds the calculation and the check as functions without side
effects. It works in this order:

1. The anchor and size step select [seven Object sizes](experiments/size-steps.md).
   Each is final. The icon and text use proportions of that size.
2. A density picks five neighbouring steps for the five sizes. Every other size and gap
   moves as much as the object of its size does, and every other text as much as the text.
3. Each derived size takes the nearest even value. It then moves up while a contract needs it:
   to hold its line of text, to differ from the size below, or to keep the order of
   its row.

A role then has one value per size, because it means different things in different
sizes: `size/s-3_000` is the object of an extra small button and the icon of a medium
one, and the two no longer move together. The rows of the `size` level solve this, because
the object and its icon have different names there. Only the `look` block of a contract
uses the rows, and the size rows of the contracts do not, so the check still moves today's
roles.

The check reads the size rows of every contract, and the proportions of Button. A
setting fails when a size falls or merges with its neighbour, two fields of a row
change places, a line of text no longer fits, text or icon is out of proportion,
or steps come too close. Merged gaps, broken sums and
targets under 24 are counted, but do not fail a setting. The report explains each.

Three facts about contracts are written in the module by hand, because a size row
does not record them: which boxes stand beside their text, which fields Button Inner
draws, and which values are the sum of others.

## `build-components.mjs` — a component from its contract

Makes a component from the `look` block of its contract (STD-08), in code and for Figma.
Button, Button Icon, Button Inner, Label, Input Text, Select, Dropdown and Dropdown Item Default have this block so far.

```bash
npm run components:generate
npm run components:generate -- --anchor 34 --size-step small --densities regular,compact --primary teal --danger rose --out build/teal
```

| Written to `build/generated/`, or to `--out` | What it holds | Changes with the setting |
| --- | --- | --- |
| `<name>/` | the styles, the Svelte file and `props.ts` of a component | no |
| `tokens.css` | the tokens, and after them the rows of sizes in every density that the product has | the colours with the tones, the rows with the anchor, the size step and the densities |
| `figma-library.json` | the data of the Figma library | only the variables: their values, and the densities as modes |

`--out` has to be inside `build/`, because the directory is emptied first.

The generator does not know any component by name. A recipe in `recipes/` says what a kind
of control does, such as the native attributes of a button, and the contract says the rest.
The eight kinds are `button`, `icon button`, `inner button`, `label`, `text field`,
`select`, `option` and `list`. Each produces styles, a Svelte file and a Figma
drawing. The first two share [one recipe](recipes/button.mjs) and
[one family look](../docs/components/families/button.yaml). A text field
and a select are the same box in a form, and what they share is in `recipes/field.mjs`. A
recipe can read the look of a component that stands inside or around its own: a list needs
the height of an option to know how high it may grow. The other known facts are the ones
that no product changes:
focus, reduced motion, forced colours, and the icon that moves out by a tenth of its size.
A property that the kind of control does not know stops the build, because the made
component would silently ignore it.

`lib/look.mjs` reads and checks the block. `validate:registry` runs the same check, so a
name that does not exist fails there, before anything is made.

**The package has these eight components as they are made here**, and the rest of its
components are written by hand. A sheet that is written by hand does not style a made
component on its own, and `npm test` checks that. Some things a made component takes from
the package: the script that measures the parts at the sides of a field
(`behaviors/input-text.ts`), the shadow of a surface, how a list comes and goes, and the
styles of a scrollbar. A made sheet names each shared sheet that it needs with `@import`.
What opens a list and moves through its options is behaviour, and it stays in the package
(`behaviors/single-select.ts`). It finds the parts by their class names, so the names of the
classes are part of the recipe.

**The made components differ from the ones that they replaced in four things, beside the
sizes:**

- **The focus ring of an option stands inside it.** It was outside, where it
  needs 4 px around the option. A list cuts what lies outside, and in small sizes, in compact
  density or at a low anchor there are only 1 to 3 px.
- **The mark of a check in Select takes the place of its whole square**, as in Input Text.
  It hung out by 2 px, so the same mark stood at two distances from the text.
- **The placeholder of Select stands where the value stands.** The space above and below it
  was cut, which moved it by up to 0.6 px in four of the five sizes.
- **Button Inner alone is as high as an object of the size and density around it.** It was
  always 40 px. Whoever holds the button gives it another size: Select gives
  it the size of a small icon.

### The setting of a product

`lib/setting.mjs` takes what a product chooses and gives the tokens of that product. Without
a choice the result is Stylos as it is today.

| Option | What it is | Allowed values | Today |
| --- | --- | --- | --- |
| `--anchor` | the height of a medium object in regular density, in pixels | even numbers from 32 to 48 | 40 |
| `--size-step` | distance between sizes around Regular M | small, large | large |
| `--densities` | the densities that the product has, with a comma between them | `regular`, and `compact` and `spacious` if it needs them | all three |
| `--primary` | the hue of the main colour | a hue of the palette, but not black and white | `indigo` |
| `--info` | the hue of information | the same | `blue` |
| `--success` | the hue of success | the same | `green` |
| `--warning` | the hue of a warning | the same | `amber` |
| `--danger` | the hue of danger | the same | `red` |
| `--colors` | the palette as a person changed it in Colors: the draft that Colors downloads | a file | none |

- **Every product has the density `regular`.** It applies where nobody names a density, and
  Figma gives it to every new frame. The other two are only in the files of a product that
  chose them.
- **The colour of a tone is a hue and not any colour.** Every hue of the palette has the same
  steps, tuned by hand for both themes. So each role of the tone takes the same step of the
  new hue, and no colour is calculated. `npm test` checks with all 22 hues that text can be
  read: at least 4.5, and at least 3 on the surfaces of success, warning and danger in the
  light theme, where the hues of today have 3.1 to 3.4.
- **Any tone can have any hue.** A product whose main colour is red takes another red for
  danger. Nothing warns when two tones look the same. In the dark theme
  `red` and `rose` nearly do, and so do `amber` and `yellow`.
- **The palette gets more hues in Colors.** A person copies a hue there (Add row), turns it,
  gives the new angle to the whole row and makes the colours displayable. Every step keeps
  its lightness, so this is a hue like the others and text can be read on it. `npm test`
  checks it for every hue of the palette, turned by 15 degrees to both sides. A larger turn
  can need a few corrections by hand: on red turned as far as green the contrast is 4.1, and
  on `green` it is 4.8.
- **`--colors` is needed only until Colors and the generator are one service.** A role that a
  person gave another hue in Colors keeps that hue.
- **The grey of text, borders and pages is not a choice.** That is the tone `base`.
- **The choice becomes a draft in the format of Colors**, and the reader of those drafts
  checks it. The roles named after a hue do not change.
- **The halo of a focused field follows the main colour.** It is recorded as a colour and not
  as a role, so it takes the step nearest to the recorded colour. Its opacity stays.

The original generator options and legacy locks use this compact setting. `configurationOf` expands it into a complete configuration before saving.

```json
{
  "anchor": 34, "sizeStep": "small", "densities": ["compact", "regular"],
  "tones": { "primary": "teal", "info": "blue", "success": "green", "warning": "amber", "danger": "rose" }
}
```

`lib/size-css.mjs` writes the sizes. An element with `data-size` picks the steps of its
size, and the nearest `data-density` around it says how large they are. It names one of the
densities that the product has. Without the attribute the density is regular. The gaps of a
page take the medium size.

### The one entry to a setting

`lib/generator.mjs` answers every question about a setting. The command above asks it, and the
service where a product sets up its version will ask it too, so both get the same files from
the same setting. It writes nothing. The build of a product asks only `lib/setting.mjs` under
it, which needs neither the contracts nor the icon font.

| Function | What it gives |
| --- | --- |
| `choicesOf(root)` | available heights, size steps, sizes, required size, spacing shifts, icon scales, densities and hues. For each tone it has the roles with their steps, and the colour of its filled button in every hue |
| `checkSetting(root, setting, colors)` | what is wrong: a list of places, such as `tones.danger`, each with the reason. An empty list means that the product may have the setting |
| `generate(root, setting, { before, colors, policy })` | styles, heights by size and density, a contrast report, compact remarks and the Figma library |

- **`colors` is the draft that Colors downloads**, for a product whose palette a person changed
  there. `choicesOf` does not take it yet and offers only the hues of Stylos.
- **A setting needs every value.** The one of today does not fill a gap, because then a new
  release of Stylos could change a product that chose nothing new. Only the command line fills
  what its options leave out.
- **The contrast report covers the whole setting.** It includes outline and ghost buttons,
  unchanged colours and unresolved uses. Pass a [policy](#contrast-policy) to select notices.
  The project applies the publication decision. The generator always returns the preview.
- **Compact remarks** show the worst changed AA text failure per filled button tone and
  mode. The comparison uses the previous tone choices in `before` or the Stylos defaults.
  For a comparison of complete palettes and role overrides use `project -- analyze`.

### The library in Figma

`lib/figma-library.mjs` turns the record of sizes, the tokens and the contracts into plain
data: the variables, the shadows, the icons and the component sets. `figma/apply.mts` draws
that data. It runs inside Figma and gets the Plugin API as an argument. The plugin in
[`apps/figma-plugin/`](../apps/figma-plugin/README.md) is this function with a panel around
it. A session can also run it through its connection to Figma, and only in a test file. It
takes the types out first, with `runnable` of `build-figma-plugin.mjs`.

- **The library has every colour, not only those of the made components**, because a
  designer also builds components of their own from it.
- **The theme is switched in one place, the collection `color`.** Each theme has its own
  palette without modes, as in the library that people draw, because Figma chooses the mode
  of every collection on its own.
- **A designer picks a size by its meaning.** Each row of `size` has a line in
  `tokens/_density.yaml` that says what it is for, and Figma shows it. The allowed numbers
  are in the collection `scale`, which is hidden from other files.
- **It matches stable keys in the generated file.** The [identity helpers](figma/identity.mts)
  use registry IDs, fixed set choices and sorted variant axes. Existing v1 files can adopt
  unique matches by old name and kind within the same parent. The v2 adapter keeps layer
  and property labels separate from their keys. Reordering moves the existing layers.
  An icon that is there already keeps its drawing.
- **Another setting changes only the variables.** The components, the shadows and the links
  from other files stay. A file has one setting, so another product has another file.
- **A density is a mode of the collection `density`.** One that the product added is a new
  mode. One that it gave up stays with the numbers that it had, because frames may use it, and
  the report lists it. A variable that comes later takes the number of regular there. A person
  deletes the mode.
- **It can look without writing.** With `write: false` it returns the same report and leaves
  the file as it is. The report names what is new, what changes with the values before and
  after, and what the library does not know.
- **It deletes nothing.** A variable, a mode or a variant that the library does not know is
  listed in the report, and a person decides.
- **An icon has a place narrower than itself.** Figma has no negative margin, so the icon
  hangs out of a frame of the row `object/icon place`, towards the edge of the component.
- **A component inside another one is its instance.** The label of a field is an instance of
  Label, so Label is drawn first. A field cannot be made without a look of its label.
- **A list has slots.** The options, the search, the way back and the buttons each have one,
  and a designer puts anything there. The bands are off at first. Figma does not show the
  properties of a component inside a slot at the top, so a designer opens the option itself.
- **A field has more variants in Figma than in code.** Nobody types there and there is no
  pointer, so hover, focus and a filled field are variants.

`npm test` holds the data against the record in every setting, against `tokens.css` and
against the made styles, and draws it into a small stand-in for the Plugin API
(`figma/stand-in.mjs`). It also runs the built plugin there. The stand-in has no layout, so
sizes on the canvas are compared with a browser by hand, at today's setting and at 34, Small
and `teal`. Figma rounds the width of a text, so a button there may be up to 1 px wider or
narrower.

## `build-figma-plugin.mjs`

```bash
npm run plugin:build   # build/figma-plugin/
```

Bundles the Figma installer, drawing code and Studio Connect panel with the
release and build ID. Writes two maintainer inputs from the pinned Studio
revision, desktop plugin files and an offline `preview.html` with a Plugin API
stand-in. See [the plugin guide](../apps/figma-plugin/README.md).

## `build-ui-types.mjs` and `build-ui-stories.mjs`

The `@stylos/ui` generators (SPEC 0009 §4), run together with `tokens:css` by `npm run ui:generate`. Both read the registry through `lib/registry.mjs` and generate only for components that have a directory under `packages/ui/src/components/` — a directory appears when a component's `.svelte` is written, and a directory matching no registry entry fails the build.

`build-ui-types.mjs` writes `props.ts` per component from the entry's `api`, under FND-NAMING-05 — variant values as a string union, verbatim; `text` and `string` as TypeScript `string`, while the registry retains their different roles. Native `event` properties generate `onclick` and window action callbacks as `MouseEvent` handlers, and `oninput`, `onchange` and dialog `onclose` as `Event` handlers; unsupported event names fail generation. Event callbacks have no serialized default and stay out of generated Storybook args and static preview assignments. The naming conversion is documented in `packages/ui/README.md`. A wrong prop value is a compile error and the 1:1 props ↔ `api` mapping is checked by the compiler rather than by eye. This is the condition under which TypeScript was accepted (ADR 0002): types are generated, never hand-written.

`build-ui-stories.mjs` writes one Svelte CSF story file per component into `apps/workshop/stories/generated/`, with one `default` playground and registry-derived Controls. Variant values remain selectable in Controls; text/string examples supply a starting value when a default is absent. Regeneration preserves the watched directory and removes stale generated story files individually.

Both outputs are gitignored and rebuilt, like every generated thing.

## `build-ui-icons.mjs` — the icon preset

```bash
npm run ui:generate       # assets/icons/manifest.yaml + the pinned font → packages/ui/dist/icons/, icons.ts
```

Draws every name the pinned `material-symbols` package declares out of its variable font at the one instance the manifest fixes — Rounded, `wght 500`, `FILL 1`, `GRAD 0`, `opsz 20` — in about a second, under FND-ICONS-14. The font work lives in `lib/icon-preset.mjs`; this writes the outputs:

- `packages/ui/dist/icons/<name>.js` and `.d.ts` — one module per mark, `{ name, viewBox, paths }`, which a consumer imports and passes to `registerIcons`;
- `packages/ui/dist/icons/<name>.svg` — the same geometry as a file: the upstream `0 -960 960 960` box, `currentColor`, no size, no ARIA;
- `packages/ui/src/components/icon/icons.ts` — the registered marks, which Icon resolves without an import, and the `IconName` union of every catalogue name.

Data rather than markup, so nothing parses markup at runtime and nothing anywhere needs `{@html}` — no injection shape, no sanitiser to keep. The emitted shape is SPEC 0012 §4, which is also the shape a client's replacement set has to satisfy, so the default set and a replacement are one type. The catalogue directory is cleared first, so a mark a newer font no longer declares cannot survive into the package. Nothing is committed: the manifest and the version `package-lock.json` pins reproduce every drawing.

A declared name that does not shape into exactly one glyph is skipped and reported. A **registered** name that does not stops the build: the components render those without being asked, and a blank one that ships is worse than a build that stops. `lib/preview.mjs` draws the registered marks the same way for the static component pages.

**This is the exception to the dependency-free norm at the top of this file**, and the only one: `fontkit`, `wawoff2` and `material-symbols`, all devDependencies. Instancing a variable font and reading a glyph outline is genuinely not something plain Node can do, and the alternative — the stock `@material-symbols/svg-NNN` packages — cannot supply `opsz 20`, because those are drawn at `opsz 48` and optical size is a redrawing rather than a scale. `wawoff2` is there for a narrower reason: fontkit's `getVariation` cannot read a WOFF2, so the packaged face is decompressed to TrueType in memory first.

*Until 2026-10-21 a separate `npm run icons:import` drew only the names listed in the manifest and committed them under `assets/icons/svg/`, and this step restated those files. A consumer could use only the marks someone had added; FND-ICONS-08 is retired.*

## `check-ui-release.mjs` — Stage 5 acceptance

After `npm run ui:build` and `npm run workshop:build`, run `npm run ui:verify`.
Every acceptance command rebuilds the UI package before collecting evidence.
It reads core membership from `PLAN.md`, verifies props and export paths, and
renders through the fresh `dist/package/index.js` entry. It checks exact root
class tokens and forwarded variant attributes, crossing visibility gates with
the variant product so open windows and descending sorted headings are covered.
Other booleans are exercised independently. CI performs packaged SSR acceptance.

`npm run ui:verify:browser` serves a loopback harness at `http://127.0.0.1:4174`.
Its Run button constructs every case in light and dark, runs axe on the Default
examples (opening Modal and Drawer and waiting for finite animations), and checks a separate HTML/CSS core page
with no JavaScript. Fonts and per-component styles resolve through the package
exports. Inspect component also exposes representative native forms and overlays
for manual checks. Browser results are written to `build/ui-release/browser.json`;
`npm run ui:verify:results` fails on incomplete, failing or stale evidence.
The fingerprint covers source code, tokens, fixtures, tools, lockfile, fonts,
text-style records, dist bytes, generated cases and the independent HTML. Resource
responses use the run's immutable bytes; report upload rejects changed inputs.
The report is versioned and validates shape and completeness. Split UTF-8 bytes
are decoded after collection; oversized uploads receive a 413 response. Browser
checks require loaded Georama faces, include WCAG 2.1/2.2 A and AA rules, and
record deferred exceptions, unhandled rejections and console warnings/errors.
Automated rendering
and axe findings do not establish visual parity or screen-reader support.
See the [acceptance record](../packages/ui/verification/0.2.0.md) for measured scope.

`loadRegistry` normalizes quoted boolean defaults once, before every consumer,
including component-page examples. `propertyDefault` provides the shared default
selection for Storybook args and static previews; variant strings stay strings.

## `build-ui-css.mjs`

The independent CSS export (SPEC 0010 §2.2), run by `npm run ui:generate` after the two generators above. It copies each built component's authored `src/components/<name>/<name>.css` to `packages/ui/dist/css/<name>.css`, embedding local SVG mask URLs as data URLs with their original bytes, and concatenates all of them, in registry order, into `dist/css/stylos.css` with a generated header naming the version and the components inside. No geometry or token transform, no minification, no autoprefixing — a build that improved a value on the way through would be a second source of it. Neither output contains `tokens.css`: a consumer links tokens separately, because that is the file a client theme overrides. A component directory without its authored CSS fails the build.

The CSS build fails loudly on: two token names that slugify to one custom property, naming both; a hue-named role bound off the hue it names; a `var()` referencing a name the file does not define; the two scopes declaring different sets of properties; a string token with no authored fallback stack; and a token in `tokens/` that did not reach the output — there is no allowlist and no pruning by current usage, because that would make the CSS a function of the component set rather than of the token set.

`tokens:check` and `tokens:import` fail loudly on: a reference that does not resolve or that loops; a token with neither a value nor a reference; a reference bound across modes (a dark-mode variable pointing into `palette.light`); token names differing between a collection's modes; a colour space other than sRGB, which cannot be stored as hex; and a YAML round-trip that does not reproduce what was intended. Colours that are not 8-bit representable are warnings, not failures — `--strict` promotes them.

## `build-text-css.mjs` and `build-prose-css.mjs`

Run by `npm run ui:generate`. Both project complete styles from `figma/text-styles.yaml` through the same declaration renderer. `build-text-css.mjs` writes one class per style to `packages/ui/dist/text.css`; unresolved styles are reported and skipped. `build-prose-css.mjs` writes `packages/ui/dist/prose.css`, applying recorded body and heading text-style declarations and document margins under FND-TYPOGRAPHY-11, FND-TYPOGRAPHY-12 and FND-TYPOGRAPHY-13. Content generation fails on missing, incomplete or unresolved required styles. The public style selection, block-flow requirements, element mappings and stylesheet imports are described in the [package guide](../packages/ui/README.md#content-typography).

## `lib/`

Shared, dependency-free modules for the above.

`lib/theme.mjs` dresses the generated pages from `tokens/`. Eighteen colour roles, six radii, a seven-step type scale and both families, each an address into the canonical set, resolved on every build through the same loader `tokens-report.mjs` uses and emitted as custom properties for light and for dark. SPEC 0002 §4.3 asked for no hand-coded Stylos colour in the viewer and there is none — the rule it was protecting is that a copied value rots, and a resolved one cannot. It is a theme and not an implementation: the pages are hand-written HTML, no Stylos component is used in them, and it is not the CSS build — that is `build-css.mjs` below, SPEC 0007. A role whose token stops resolving is dropped and named on stderr rather than defaulted, so a page degrades to the browser's own colours instead of to a wrong one.

`lib/yaml.mjs` is a writer and reader for a deliberately restricted subset of YAML, as a matched pair — block collections only, everything non-numeric quoted, no anchors or flow syntax. The reader throws on anything the writer would not have produced, naming the line. This is what keeps `tools/` dependency-free without pretending to implement the YAML spec; if the subset stops being enough, that is the signal to take a dependency in a new decision record, not to stretch the parser.

`lib/convert.mjs` turns Figma's DTCG shape into canonical documents, and holds the checks that only mean anything while the raw export is in hand — colour space and 8-bit representability.

`lib/verify.mjs` checks the canonical set against itself — every reference resolves, none loop, mode dependence is declared.

`lib/tokens.mjs` loads `tokens/*.yaml` into an in-memory model and resolves references — following `effect/shadow/color/base` through `color` into `palette`, in whichever theme is asked for. It is the one place that knows the canonical shape. The Colors editor's snapshot is projected through this loader too.

`lib/special-colors.mjs` generates the special colour roles from `tokens/_special.yaml` and validates that scale (FND-COLOR-14). `lib/tokens.mjs` applies it when loading `color`; `loadCanonical(root, names, { derived: false })` returns the record alone, for the importer and for `check-tokens.mjs`.

`lib/icon-preset.mjs` reads `assets/icons/manifest.yaml`, locates the pinned font package wherever `node_modules` is, and draws marks from it — the one module here that is not dependency-free, for the reasons under `build-ui-icons.mjs`.

## Future candidates

Not built yet. The reasoning was decision 0001; what survives of it is the rule that a Figma library has one author, in [`ARCHITECTURE.md`](../ARCHITECTURE.md) §1:

- A Figma REST API script to pull variable snapshots and/or component screenshots automatically, now that a real component inventory exists to point it at (`docs/components/registry/`).
- Link/heading/duplicate-rule validation across skill sources (not implemented — `build-skills.mjs` currently only validates structural completeness, not cross-skill rule conflicts).

Local relative CSS imports are expanded for independent component styles and documentation previews. This lets Checkbox Label/Text share the option layout and Input's original SVG masks while each CSS export remains self-contained. Import cycles fail the build.
