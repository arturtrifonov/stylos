# Stylos — plan

What has been released, what is worked next and what waits in the queue. Status is not kept here: what is done is answered by the repository and by git.

Not normative. Rules live in [`ARCHITECTURE.md`](ARCHITECTURE.md) and the guideline directories under `docs/`; they win on any conflict. The vocabulary — milestone, release, wave — is [`ARCHITECTURE.md`](ARCHITECTURE.md) §8.

## Releases

| Release | Date | What it is |
| --- | --- | --- |
| `0.1.0` | 2026-09-05 | The contracts of the core set are fixed and the Figma library implements them. |
| `0.2.0` | 2026-10-17 | The first code release: Svelte 5 components, independent CSS, generated tokens and the workshop. |
| `0.3.0` | 2026-11-03 | Acceptance of the starting set is closed, with its limitations recorded in [the hand-off](packages/ui/verification/0.3.0.md). |
| `0.4.0` | 2026-12-15 | Divider, Mark and Uploader join the core; Modal, Drawer, Switcher Item and Alert Popup Timer gain what products asked for; Colors leaves for its own repository. |
| `0.5.0` | next | Components: wave 8, the first of alpha. |

Release notes are [`CHANGELOG.md`](CHANGELOG.md) and nowhere else. A release is cut by the owner.

## Next

The [local revision flow](tools/README.md#local-project-revisions) covers step 1. The
[shared engine](ARCHITECTURE.md#shared-calculations) now supplies colours, geometry,
[diagnostics and tracing](ARCHITECTURE.md#queries-and-diagnostics) to independent
[output adapters](ARCHITECTURE.md#output-adapters). The [geometry playground](tools/experiments/README.md)
shows seven spacing positions, individual size choices and three icon scales.
The 28 December Studio review brought 5% spacing steps and all 16 selections
containing M into the engine and both outputs ahead of step 5.3. Step 2 ends with the
[three-environment checks and editing measurements](tools/engine/README.md).

[Step 3](ARCHITECTURE.md#corner-radii) carries a project radius scale and Round
choices through revisions, previews, CSS and Figma. Checks cover all thirteen rows,
manual radii, nested lists and keyboard focus.

[Steps 4.1–4.4](#component-families) cover family settings, shared decisions
for Input and Button and stable identities in each generated Figma library.
[Step 5.1](apps/studio/README.md) starts Studio with the project list, working
drafts and two geometry controls. [Step 5.1.1](deploy/studio/README.md) runs this
workspace privately on the owner's server. [Step 5.2](#first-studio-project) shares
interactive examples with Storybook and measures the real form before
[step 5.3](ARCHITECTURE.md#studio-geometry) connects the geometry controls.
[Step 5.4](ARCHITECTURE.md#studio-colours) adds the colour editor.
[Step 5.5](ARCHITECTURE.md#studio-history-and-publication) brings comparison,
named revisions and verified publication to the same workspace.
[Step 6.1](#first-connected-product) opens verified publications to a
product through a project URL and a revocable read token.
[Step 6.2](ARCHITECTURE.md#project-connections) connects the packaged CLI
and Vite to those publications. [Step 6.3](ARCHITECTURE.md#studio-as-a-connected-product)
pins Studio to a published Stylos revision independently of its live preview.
[Step 6.4](ARCHITECTURE.md#installing-a-figma-library) connects one
Figma library. [Step 6.5](#first-connected-product) verifies the complete
publication and update cycle before the remaining families migrate.

The [Team measurements](apps/studio/README.md#preview-checks-and-measurements)
favour full CSS replacement over scanning and patching declarations. Keep
diagnostics off the drag path. Recheck input to paint in 5.3 and 5.4. The
[original baseline](tools/engine/README.md#repeatability-and-provisional-targets)
ends at layout and cannot establish a frame rate.

## Transition to Stylos Studio

The [target architecture](docs/studio.md) brings design, frontend work and agent access into one project. This sequence applies to the generator work. The component release schedule and the wave and milestone tables below stay separate.

In step 1, use [Stylos as the default project](docs/studio.md#projects-in-studio). Verify that a new project can copy its published settings once, build independently and keep its own history when either project changes. There is no project inheritance.

Exercise the [project and revision contract](docs/studio.md#project-and-revision-contract) with the local example. Edit a palette step, add a hue and reassign a single semantic role in dark mode. Save, reopen and build offline without Colors. Check that the original coordinates and the binding survive, and that restoring an earlier revision creates a draft without moving the publication.

In step 5, make the account's project list the Studio home page. Show Stylos alongside the other projects. In step 6, use a published Stylos revision for Studio itself and check that another application can use the same project and update independently.

| Step | Work | Ready to move on when |
| --- | --- | --- |
| 1. Project revisions | Separate the Stylos release from the project revision. Specify the full input, project identity and format versions for the lock file and plugin. | Save and reload the default project, a second size and density profile, and a palette with both an edited step and a new hue. The preview, package build and Figma data agree. An unsupported format fails before changing the project. |
| 2. Shared calculations | Separate file access and output generation from the engine. Keep palette calculations and role resolution available to every Stylos consumer. | The editor, server-side code and offline product build can run the same calculations on the same inputs. The default look is unchanged. |
| 3. Corner radii | Take the first new setting through both libraries, from the project scale to the roles on Button, Select, Dropdown and its items. | Nested components retain their own steps, focus follows the resolved shape, circles stay round and the component API stays the same. |
| 4. Component families | Use Select and Button Icon to separate shared decisions from web behaviour and Figma layout. Introduce stable IDs and a mapping to the project's Figma nodes. | One change to a shared decision reaches both outputs. A rename preserves existing instances in a test file and a repeat run makes no changes. |
| 5. First Studio project | Implement the [colour editor](docs/studio.md#colour-editing) with the Colors layout, Huetone controls, live contrast and semantic role editing. Expose separate AA and AAA controls in project settings. Connect colour and geometry to one Studio draft, history and publication flow. | Moving a slider updates contrast and the live form immediately. One undo reverses the drag. Colour and geometry changes save together. Import reports unsupported themes and preserves the original. Failed publication keeps the previous revision available. |
| 6. First connected product | Connect Studio, a frontend and the project's Figma library through published revisions. | A product and a separate Figma design can independently adopt two publications and return to the earlier one. Version mismatches are visible. |
| 7. Family migration | Convert the remaining components with their dependencies. Extend the [foundation settings](docs/studio.md#foundations) and replace separate HTML previews family by family. | Each migrated family has recorded coverage for supported settings, browser behaviour and the real Figma library. |
| 8. Complete Studio and retire old paths | Finish the Studio workflows that replace manual imports, duplicate editors, older plugins and preview templates. | Each path has a tested migration, a way back and no active consumers before it is retired. |
| 9. Agent access | Support [authoring a project from a reference and using the installed library](docs/studio.md#agents). | An agent can produce a reviewable revision with documented differences from the reference, and build a form against the installed API. |

### First Studio project

Use [Stylos as the first working project](docs/studio.md#first-studio-project) and an
independent copy to exercise the workspace. Test the design at 1360 and 1024 px.
Keep the same Team example while editing its primary colour, size and corners.
Check the full-width palette, the return to the example and the distinction
between a saved draft, a saved revision and a publication.

| Step | Scope | Acceptance |
| --- | --- | --- |
| 5.1 Workspace | Local Svelte 5 editor and project list, Node.js service, SQLite, versioned autosave and IndexedDB recovery. Exercise shared undo and redo with base size and Medium radius. | Open Stylos, copy its publication, edit both controls, undo once and reopen both projects independently. Keep a drag to one undo. Prevent stale writes across tabs. Recover local edits after a failed save and reload. |
| 5.1.1 Shared host | Serve the public site at `stylos.arturtrifonov.com` and owner-only Studio under `/app/` through Caddy. Deploy each independently. Keep SQLite and artifacts across upgrades. | Check existing public URLs and Pocket ID routing before DNS cutover. Verify public HTTPS and owner sign-in after the switch. Deny anonymous project access. Restore a snapshot, verify rollback and refuse incompatible builds. |
| 5.2 Live preview | Share Team (default), Toolbar and Components with Storybook. Compare Draft and Published in one isolated frame. Coalesce slider input and retain the last valid preview on error. | Check generated CSS parity, all sizes and states, keyboard use and open Select alignment at 1360 and 1024 px. Preserve per-project inputs across scenes, tools, modes and comparison without editing the draft. Profile validation, full and incremental CSS updates and input to paint against the [baseline](tools/engine/README.md#repeatability-and-provisional-targets). |
| 5.3 [Geometry](ARCHITECTURE.md#studio-geometry) | Connect Scale, Density, Spacing, Corners and Families to one draft. Use 100% by default for icons and include manual radii, Round inheritance and reset, Shadow and Tag examples. | Check M alone, S–M–L and a selection with gaps. Verify unchanged dimensions, aligned rows, Round and nested controls. A whole drag is one undo. The table and preview switch density together without dirtying the draft. |
| 5.4 Colours | [Palette → Semantic → Special](ARCHITECTURE.md#studio-colours), Colors layout, Huetone controls, group operations, live contrast, import and AA / AAA policy. | Edit a dark binding and geometry in one draft. Undo across tools. Preserve authored coordinates. Report unsupported import data before writing. |
| 5.5 [History and publication](ARCHITECTURE.md#studio-history-and-publication) | Compare inputs and resolved changes, save a named revision, restore into a draft and publish verified outputs. | Restore without moving the publication. Block a failing check or build without losing the previous outputs. Verify the lock, CSS and Figma library all identify the same inputs. |

For 5.3 use the [authored size rows](tools/experiments/size-steps.md)
for Small and Large. Check all 18 rows in all three densities, including Compact XS at the floor
and Spacious XL above 64 px. Compare the same values in Studio, CSS and Figma.

For 5.3 compare Draft and Published with different available sizes and
densities. Check both ends of the scale with spacing, icon proportions and
an open Select. Check all seven spacing positions, mixed-size column
alignment, family overrides across default changes, reset, keyboard focus
and recovery after reload. Measure input to paint on the same Team example
at 1360 px and check the layout at 1024 px. Leave colour and revision
actions for 5.4 and 5.5.

For 5.4 use one [editor](apps/studio/src/colors/Editor.svelte) in Studio
and the [local sample](tools/experiments/README.md#studio-colour-editor).
Keep the workspace frame alive and the inspector available during preview.
Check that Published stays read-only. Save project contrast policy and
draft changes atomically and exercise stale writes and recovery.
Validate a Colors file against the current draft, preview affected values
and reject unsupported themes without partial edits. In Palette, drag a point on each of the
three Colors gamut fields. Verify both colour spaces, unavailable regions,
the other two fields, numeric inputs, group edits and single-action undo.
Exercise the Studio channel controls with the sRGB limit on and off.
Check a hue with disconnected ranges, an existing out-of-gamut point,
keyboard edits, pointer cancellation and a row spanning both themes.
Keep both white and black contrast readings visible together.
Add a brand row and check that components stay unchanged.
In Semantic, find Text × Primary by role and tone. Assign the row to
Primary in Dark only using the visual palette chooser. Check the release
Default, a custom Hover step, a fixed Active and a Disabled surface using
Base. Verify that changing disabled text updates every disabled sample
and that changing one disabled surface leaves the others alone.
Restore the release step and verify Light is untouched. In Special, change one
template and check its effect across existing and newly added rows.
Verify import preview, independent AA and AAA settings, undo, reload and
input to paint with the component example open.

For 5.5 test the default project and an unpublished copy. Save two named
revisions, compare settings and impact on the same form, and publish
r1 → r2 → r1 with additional draft edits. Verify all three events and
both sets of files after restart. Restore r1 with a checkpoint, save again
and check the new parent. Test conflicting tabs, warnings, blockers,
failed generation, damaged files and a cancelled confirmation. Compare
the standalone host outputs with the offline generator. Test History
at 1360 and 1024 px. Keep existing projects on their pinned build.

### First connected product

**Agreed 2026-12-31.** Follow [project connections](ARCHITECTURE.md#project-connections)
and [Figma installation](ARCHITECTURE.md#installing-a-figma-library).
Keep publication, adoption by each product and Figma library updates independent.

| Step | Work | Acceptance |
| --- | --- | --- |
| 6.1 Connect | Issue and revoke project tokens. Expose the current manifest and verified numbered publications from Studio. | Check two projects, unpublished saves, r1 → r2 → r1, a restart, damaged files and revocation. A token cannot reach the editor. |
| 6.2 Frontend | Ship init, read-only status (including JSON) and latest or numbered pull in the UI archive. Bind secrets outside git. | Run the packed example against Studio, compare lock and CSS hashes, roll back and build twice offline. Fail closed on revocation, tampering and build mismatch. Verify existing CSS and Figma after isolating CLI changes from build identity. |
| 6.3 Studio | Pin the editor to hosted Stylos r2 through the CLI files and Vite. Use the published roles, geometry and controls. Prepare incompatible updates offline before the editor build. | Change the draft and publish without restyling the editor. Adopt a visibly different publication in the example, then Studio. Roll back only the example. Reject a mismatched lock and build without credentials. |
| 6.4 Figma | Update the permanent original from Published in Stylos. Duplicate that file. Preview and apply one verified publication to local variables, styles and components. | Verify copy identity, independent installations, retained modes, preserved overrides and repeat application without external imports. |
| 6.5 End-to-end | Run the [invitation form](tools/studio/e2e/README.md) through Studio, the packaged frontend and the Figma library on one build. | Publish A and B, update web first, republish A with Draft B intact and return Figma first. Check each installation against its own revision. Verify overrides in a separate design and reproduce A offline. |

**Amended 2027-01-01.** The developer account maintains one
[original Figma library](docs/studio.md#connect-a-figma-library) through
the same publications that supply new projects with defaults. The original
is connected to `stylos` r2. A native duplicate connected independently to
r2 in the same account. Recheck the original after each publication.
Before moving to step 7, check a manual duplicate from a second
account without access to the original team libraries. Verify the default
appearance before connecting Studio, then update and roll back in place.
Defer Community publication and check that distribution path separately.

**6.5 acceptance, agreed 2027-01-01.** Automate the [publication cycle](ARCHITECTURE.md#end-to-end-verification)
in Chrome and the Plugin API model. Check stale or mismatched inputs and
retry after interruption. Keep the hosted Connect run with real Figma
publication, another account and a consuming file open until observed.
Record any unverified steps separately. A green CI run covers only
the automated portion.

The earlier two-file [single-account Figma check](docs/studio.md#figma-template-experiment)
covered pending updates on other pages, the swapped icon colour in Light
and Dark, and the spacing comparison in both directions. Repeat the appearance and rollback
checks with the single-file hosted installation.

**Reordered 2027-01-01.** Close step 6 with this check. Defer the
agent catalogue, shared usage examples and project queries to step 9,
after family migration and Studio completion. Keep the existing product
CLI and the examples already shared by Studio and Workshop in use.

Use the [Figma experiment](docs/studio.md#figma-template-experiment) as the
baseline for 6.4. Keep functional marks and swappable slots private to
the components that use them. Defer the icon library entirely. Exercise two
installations of one project, an unavailable or stale publication, rollback
and a second comparison. Before distribution repeat with another account
and a separate design file with edited text and instance swaps.

### Component families

Follow the [family contract](ARCHITECTURE.md#component-families). Each component
has one family, including singletons. Projects customize the system and the
choices each family exposes. The release owns component-specific decisions.

| Step | Outcome and acceptance |
| --- | --- |
| 4.1 Model | Compile membership and stable IDs. Resolve one state and its available parts on demand. Check family inheritance, shadow suppression, migration conflicts and reusable Round bindings across sizes and densities. |
| 4.2 Input | Compile one field look for Input Text and Select. Check all 140 variants of each, mark and Label decisions, optional parts, contrast and focus with shadows off. Preserve keyboard and form behaviour. Input Search and Text Area inherit family settings until their step 7 migration. |
| 4.3 Button | Generate both buttons from one treatment and focus contract. Bind both glyphs to `object/icon`. Check all 600 variants, independent focus, contrast, Round, shadow suppression, form behaviour and the named tooltip. Keep Button Icon square and Button Inner independent. |
| 4.4 Figma identity | Match by stable keys in private plugin data. Preview v1 adoption and retained objects. Block ambiguous changes. Verify renames with text, visibility and icon overrides in a test file, then compare again with zero pending writes. |

### Shared calculations

Take step 2 through small pull requests into `stylos-from-contract`. Keep the [three example revisions](apps/example/README.md) throughout. Compare the standard look, the smaller regular-only profile and the custom palette with a dark override. A change to the build fingerprint alone may update the example lock.

| Step | Work | Acceptance |
| --- | --- | --- |
| 2.1 Inputs and boundaries | Create the private TypeScript package, define the release input, project configuration and initial result, and isolate file loading. | A JSON definition works without Node or a DOM. One prepared release handles all three configurations in any order. The existing outputs retain their values and references. |
| 2.2 Colours | Move OKLCH and CIELCH projection, palette operations, role and special scale resolution, transparency and contrast to the engine. | Original coordinates survive gamut mapping. A bulk tone edit and a single-mode override survive reopening. The same foreground and background give the same ratio in every caller. |
| 2.3 Scale and density | Resolve [base sizes and one spacing scale](ARCHITECTURE.md#base-sizes-and-spacing), proportions and component rows. Support −3 through +3 in 5% steps and any size subset containing Medium. Apply 90%, 100% or 110% to Object and Element icon shares of 55% and 45%. | Defaults include all sizes, neutral spacing and 100% icons. Filtering preserves original positions and text metrics for contrast. Padding and gaps scale together. Direct steps keep mixed-size columns aligned. Both icon levels scale once. Button Inner fills a parent-supplied slot. Calculations need no CSS names or Figma scopes. |
| 2.4 Output adapters | Resolve foundations, semantic colours, geometry and ordered effect layers once. [CSS, Figma and preview](ARCHITECTURE.md#output-adapters) consume that result independently. Keep recipes, publishing and plugin execution outside the engine. | Check all three revisions, default package CSS, aliases and opacity in both themes, and all size and density rows. Render in-memory browser CSS from JSON. Read preview values and build Figma data with CSS disabled. |
| 2.5 Queries and diagnostics | Build an on-demand [dependency index](ARCHITECTURE.md#queries-and-diagnostics) with inspect, trace, dependents, compare and diagnose. Report partial component coverage. Keep the index outside revisions. | Trace colours, effects and geometry in both directions. Pin a role without changing its value, shift spacing and compare actual changes with possible dependents. Compare diagnostics across drafts and revisions of one build without rendering either library. |
| 2.6 Cross-environment checks | Replay three revisions and editing scenarios in headless Chrome, Node and the installed package. Verify independent expectations and Figma projections. [Measure editing cost](ARCHITECTURE.md#cross-environment-checks-and-editing-cost) at 1×, 5× and 10×. | CI reports the first mismatch in values, links, diagnostics or CSS. Record median and P95 for live edits, preview, inspection and comparison. Decide whether to optimise from the measurements. |

### Colour calculations

Deliver the [colour engine](ARCHITECTURE.md#colour-calculations) in four pull requests. Use
the same inputs in Node, the browser bundle and the offline package. Studio controls come in step 5.

| Step | Work | Acceptance |
| --- | --- | --- |
| 2.2.1 Color Math | Move HEX, sRGB, OKLCH, CIELCH, gamut mapping, opacity, compositing and luminance into the engine. | Both spaces reproduce the source palette. Out-of-gamut previews preserve original coordinates. A stale HEX fails before rendering. Two 50% layers retain 75% opacity. Keep revision format 1. |
| 2.2.2 Palette | Implement [atomic palette edits](ARCHITECTURE.md#palette-edits), channel adjustments, absolute and relative curves, row duplication, step insertion, reset and explicit sRGB fitting. | A dark-only edit leaves light and unselected cells intact. A failed edit changes nothing. Reopening reproduces authored coordinates and both outputs without replaying the controls. |
| 2.2.3 Semantics and modes | Deliver [six tones including Base](ARCHITECTURE.md#semantic-colours-and-modes), per-mode inheritance, step and fixed overrides, group edits, special templates, opacity, focus and revision migration in one PR. | A fixed dark override survives a tone change and reopening. A custom step follows the new hue. Reset uses the current default. Version 1 migration reports uncertain choices. CSS and Figma agree. |
| 2.2.4 Analysis | Check [contrast](ARCHITECTURE.md#contrast-and-diagnostics) across arbitrary pairs, palettes, semantic roles and component states. Compare revisions and suggest nearby steps. Expand coverage with the contracts in step 4. | Changing only the dark primary button fill from indigo/700 to indigo/200 exposes the contrast drop from 10.19 to 2.80 even when the tone stays the same. An unknown backdrop stays unresolved. All nine AA and AAA policy combinations preserve the evidence. A blocked publication leaves drafts, history and prior files intact. |

Exercise step 2.2.2 by reducing chroma across selected rows, copying lightness across a
step and inserting step 750. Compare previews from the same starting point, including a
return to zero. Check copied coordinates outside sRGB even when the HEX stays the same.
Defer renaming and removing palette entries until role dependencies are available.

## Next component wave

The next wave is wave 8, the first of alpha. Its entries are not chosen yet; the owner names them, and the wave is added to the table below when they do.

A component is done when it is drawn in Figma or its contract says there is nothing to draw (STD-05), its contract is `ready`, it is implemented in `packages/ui` and shown in the workshop, and the checks of [`CLAUDE.md`](CLAUDE.md) pass.

## Waves

The starting set, in the order it was built. Together the waves are the checklist of the `0.1` milestone. The table is read by `tools/lib/plan.mjs` on every build, so its header and its `Entries` column are written for that reader: full registry ids, with `Radio Input / Label / Text` as the one shorthand.

| # | Wave | Entries | Ends with | Est. |
| --- | --- | --- | --- | ---: |
| 1 | Primitives and selection controls | Badge, Label, Loader, Indicator Status, Indicator Special, Button Inner, Link, Checkbox Input / Label / Text, Radio Input / Label / Text | a form column that renders from the library alone | 1 wk |
| 2 | The remaining small elements | Icon, Tag, Toggle Input / Label / Text | a filter row | 1 wk |
| 3 | The table | Table Cell Heading, Table Cell Text, Table Row Head, Table Row Body | a dense table carrying real data | 1–2 wk |
| 4 | Input | Input Text, Select, Dropdown Item Default / Parent / Checkbox / Toggle, Dropdown | a toolbar and filters above that table | 1 wk |
| 5 | The Button family | Button, Button Icon | every action on the screen | 2 wk |
| 6 | The shell | Modal, Drawer, Tooltip | a screen with its windows and panels | 1 wk |
| 7 | Urgent product dependencies | Accordion, Accordion Header, Alert Inline, Alert Popup, Alert Popup Timer, Input Search, Progress Bar, Switcher, Switcher Item, Switcher Item Icon, Tabs Horizontal, Tab Item, Tab Item Icon, Text Area, Divider, Mark, Uploader | the first product consumes provisional library components rather than inventing replacements | immediate |

## Queue

Everything after the starting set. A milestone is a decision about distribution, and its entries are the checklist that decision waits on. This table is read by `tools/lib/plan.mjs` too; every registry entry is named by exactly one of the two tables.

| Milestone | The decision it opens | Entries |
| --- | --- | --- |
| alpha | the decision that the library is ready for **internal distribution** — someone other than the author builds on it | Input Color, Input Date, Input Datetime, Input Email, Input Number, Input Password, Input Telephone, Input Time, Input URL, Multiselect, Select Cascade, Date Picker, Slider, Chips, Queryfield, Avatar, Image, Table Cell Actions, Table Cell Boolean, Table Cell Checkbox, Table Cell Expand, Table Cell Image, Table Cell Link, Table Cell Person, Table Cell Tags, Table Cell Heading Checkbox, Table Toolbar, Pagination, Button Group, Button Dropdown, Breadcrumbs, Tabs Vertical, Scrollbar |
| beta | the decision that it is ready **outside** — a product that is not ours, with the states a real screen has and an API that will not move under it | Toast, Popover, Skeleton Loader, Data Info, Metric, Card, List, Tree, Person, Event, Asset, Logo, Feature List, Hero, Code Snippet, Charts, Header, Side Panel Menu, Steps, Flex Layout, Tag Interactive, Table Cell Multiline |
| 1.0 | the decision that the library is **complete and its API is a commitment** | Code Editor, Code Editor Text Area, Code Editor Toolbar, Edit Mode, Audio Player, Video Player, Carousel |
| Parked | no decision waits on these — mobile, which this plan excludes (§8) | Bottom Sheet, Pull to Refresh |

## Not planned

- A separate distribution for external consumers, including a consumer skill, a Stylelint config, a preview bundle for Claude Design and Code Connect files. The project catalogue and agent queries are part of Studio.
- A native icon set, mobile support, framework adapters beyond Svelte, writing to the Figma library that people draw, a licence and a public distribution channel.
