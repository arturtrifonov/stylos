# Stylos Studio

Target architecture agreed on 26 December 2026. [Architecture](../ARCHITECTURE.md) describes what works today. [The transition plan](../PLAN.md#transition-to-stylos-studio) gives the order of work and the checks for each step.

The [local project commands](../tools/README.md#local-project-revisions) use JSON files for the draft, history and publications. Studio runs locally or as a private service with a separate SQLite store.

## Projects in Studio

The Studio home page lists the projects available to the account. Open any project directly from that list.

```text
Stylos Studio
├── Stylos (default)
├── [Project A]
└── [Project B]
```

**Stylos** is the built-in project for the standard look. It has its own settings, history and published revisions and uses the same generation process as every other project. Several applications can use the same project, including Studio itself. Each application chooses when to adopt a published revision.

Projects are independent. Creating a project from a published Stylos revision copies its settings once. The new project gets its own ID and starts its own history. It has no parent and never reads settings from another project. Publishing changes to either project leaves the other unchanged.

| Intent | Action | What happens when Stylos publishes a new look |
| --- | --- | --- |
| Give a product its own design system | Create a project from a specific published Stylos revision. Copy its configuration and release into the first draft. | The copy stays independent. It can change its own palette, sizes and other settings. |
| Use the standard look in another application | Connect the application to the existing Stylos project. | The application can adopt the new revision when ready. Its current build stays pinned until then. |

The default project supplies the standard design decisions. The engine defines how to interpret them. A fresh build of an existing revision must never read the latest values from the default project.

## A project in use

Open a project and try its Select on a real form. Change the corners of fields, open the list with the keyboard and compare the result with the published revision in both colour modes. Studio shows which other components use the same radius. The draft affects only the preview.

Publish the change once. The developer can pull it into the product, the designer can review and apply it in the project's Figma library, and an agent can look up the API and examples for the installed version. These actions can happen on different days. If the app uses revision 12, the Figma file has 13 and the editor has a draft based on 14, each surface should say so.

## Implementation responsibilities

| Part | Responsibility |
| --- | --- |
| Core | Holds the component contracts, foundations, rules, assets and behaviour of a Stylos release. |
| Engine | Checks the inputs, resolves references and calculates the shared component model and the values for each mode and density. |
| Studio | Lets the owner edit, preview, compare and publish projects. Its server keeps drafts, revisions and published results. |
| Frontend and Figma | Adopt published project revisions through the package and the Figma plugin on independent schedules. |
| Agents (planned) | Use Studio's authoring operations to configure a project or consult the installed library to build a product. |

These are boundaries within one system. One repository, one web application and one server process are enough. Keep file access, storage, network requests and Figma operations outside the calculations so the editor, server and local build can use the same engine.

The [engine contract](../ARCHITECTURE.md#shared-calculations) separates release data from project choices.
Studio keeps one engine for the selected build and resolves the draft after an edit.
The inspector reads values and references directly. A component preview uses the same CSS
as the frontend, generated in memory. The [Figma adapter](../ARCHITECTURE.md#output-adapters)
can build the library independently from that same result.

The [inspection API](../packages/engine/README.md#queries-and-diagnostics) lets Studio and agents
trace a value to its sources and find its possible consumers. Show confirmed changes by comparing
the draft against a second resolved snapshot of the same build. Keep changes in bindings visible
even when the two previews look identical. Show the coverage of component contracts alongside
usage counts. An empty list alone cannot justify deleting a palette step.

During a slider drag, prioritise the selected pair and the visible preview. Coalesce
intermediate moves so that the latest draft wins. Defer broad diagnostics until a pause
and compare against the starting snapshot when the drag ends. Publication still checks
the whole revision. The [engine measurements](../tools/engine/README.md) include a single
button through layout. Measure input to paint again on the Studio form in step 5.

## Two kinds of change

A **Stylos release** fixes the contracts, recipes, behaviour, assets and supported settings. Build the Svelte components, CSS, types, Figma component definitions and catalogue from those sources. A change to how Select handles the keyboard belongs in a release.

A **project revision** fixes the chosen release and everything needed to reproduce the project's look. This includes palette edits, role bindings, scales and exact asset versions. A revision can rely on immutable data in its chosen release. The default styles shipped in `@stylos/ui` come from a specific published revision of the Stylos project compatible with that release.

```text
Contracts + rules + recipes + assets
                  │
            Stylos release ──────────── shared @stylos/ui package
                  │
          + project settings
                  │
          Revision of the project
                  │
          Shared calculations
            ├── styles and assets for the installed package
            ├── Figma library data for the plugin
            └── catalogue and project settings for Studio and agents
```

Changing a radius edits the draft. Publishing that change reuses the package. Switching a screen between light and dark or between available densities uses modes already in that revision.

### Project and revision contract

| Record | What it holds | When it changes |
| --- | --- | --- |
| Project | Stable ID, editable name and description, creation and update times, references to the latest saved and currently published revisions | Renaming keeps the same ID and history. Both references can be empty for a new project. |
| Draft | Project ID, the saved revision it started from if any, chosen system build and editable configuration | Autosave updates the draft. Undo and redo operate within the editing session. |
| Revision | Document format and schema version, project ID, revision number, previous revision within this project, exact system release and build, configuration, save time and optional message | Save creates a new immutable record. The first revision has no predecessor. |
| Publication | Reference to a saved revision and the verified outputs for that revision | Publish moves the project's published reference only after validation succeeds. It leaves the saved revision intact. |

Identify a revision by the pair `projectId` and `revision`. The project owns its sequence of revision numbers. The schema version tells a reader how to interpret the document. The release and build identify the contracts and calculations to use. Two projects can both have revision 12 and a single release can serve many revisions.

Save every supported design choice, including unchanged defaults. The project configuration contains `colors`, `scale`, `density` and optional [`corners` and `families`](../tools/README.md#family-settings). Scale records the anchor, size step, available sizes, spacing and icon scale. Density records the available modes. Calculated heights, generated CSS, Figma node IDs and editor selections stay outside the configuration. The project lock file must reproduce the published look with the pinned package offline.

Restoring an older revision copies its inputs into a draft. Saving it appends to the current history. For example, restoring revision 7 after revision 12 creates revision 13 on save, with 12 as its predecessor. Upgrading Stylos also starts in a draft. Preview the changes against the old build before saving. Neither operation moves the publication by itself.

### Family settings

Button and Button Icon share the family corner and shadow controls. Use the
project icon scale for both. Round gives a pill for the labelled button and
a circle for the square one. Button Inner follows its parent slot.

Studio offers system defaults and the settings a family declares. Show one
entry for a singleton. The component view explains inherited choices and
anatomy. Changing Input corners or switching off its normal shadow affects Input Text, Select, Input Search and
Text Area together. Focus remains visible. Dropdown keeps its own elevation. A designer can bind a new component to the family's
radius or to Object / Round. Growing the frame with content preserves the
radius for the selected size. See [component families](../ARCHITECTURE.md#component-families).

### What the two libraries share

The contract gives each component a stable identity, public properties, parts, relationships, states and visual roles. A family recipe resolves the common decisions once, including which parts are present and which state takes priority. The web and Figma generators read that result.

For example, a disabled Select hides its arrow in both libraries. The web implementation handles focus, keyboard input, forms and browser events. Figma represents the state with variants, properties, variables and Auto Layout. A designer can show a hover state without adding a hover prop to the web API.

The [Figma plugin](../apps/figma-plugin/README.md) keeps stable component and variant keys beside the local IDs in each generated file. The first update of an older file previews which objects will be linked. Later renames reuse those IDs. A conflicting identity stops the update. Objects omitted by the next revision stay available to existing users and appear separately in the preview.

## First Studio project

**[Step 5](../PLAN.md#first-studio-project), agreed 28 December 2026.**
Start with the built-in Stylos project. Use a copy such as Acme to check
independence.

**Step 6.3, 31 December 2026.** [Studio itself](../ARCHITECTURE.md#studio-as-a-connected-product)
uses a published revision of the hosted Stylos project. Projects shows the
revision installed for the editor. The workspace shows the selected project's
own publication, even in a fresh local workspace where that number can differ.
Publishing or rolling back changes the available revision. Each consumer
adopts it explicitly. See [updating Studio](../apps/studio/README.md#editor-appearance).

### Application and storage

[Step 5.1](../apps/studio/README.md) serves a local workspace for one user.
Open the project list first. Create an independent project from the published
Stylos settings. The first editing tools change base size and Medium radius.
Use a single undo stack across tools, with a separate stack per open project.
Store the latest unsent or unacknowledged edit in IndexedDB for recovery.
Show the local and server values before replacing a competing draft.
Keep the current project visible and allow retry after a save fails.
The full form, remaining settings and revision actions follow in 5.2–5.5.

- Build the editor with Svelte 5 and `@stylos/ui`, using a stable set of styles
  for the editor. Resolve interactive edits in the browser with the engine
  for the selected build. Network latency must stay out of pointer feedback.
- One Node.js process owns project access and validates incoming changes.
  Reuse the project operations used by the local commands. Store project
  metadata, policy, draft, revisions and publication records in SQLite.
  Keep verified output files on disk by project and revision. The local
  commands remain usable for offline work.
- Check both the base revision and the draft version when writing. Serialize
  autosaves for the active project and acknowledge only the version sent.
  Surface pending, saved, failed and conflicting writes. Keep local edits
  available for comparison if a second tab saved first.
- Generate into a separate directory and verify the outputs and checksums
  before exposing them. Update the publication record and current pointer
  together in a transaction. A failed build, failed commit or competing
  publication must leave the last successful publication usable.

[Step 5.1.1](../deploy/studio/README.md) shares one domain. Documentation and
Storybook stay public. Open Studio at `/app/` and sign in with Pocket ID.
The editor and its management API share an owner session. [Connect](#connect)
uses project tokens for product reads. Static pages never receive
the Studio database or server credentials.
The browser still resolves edits locally. The server validates and saves the
draft. Keep the account, storage and backups separate from Colors. Local and
hosted projects are independent. Changing the host package cannot silently
move a draft to a different engine or alter a saved publication.

### Editing and preview

Keep the project, build, draft status and revision actions available across
tools. Use one undo history for palette, semantic, geometry and family edits.
During a drag, resolve each candidate against the starting snapshot. Commit
the final value once on release. Cancelling restores the starting value.
Changing projects isolates the editing sessions.

[Step 5.2](../ARCHITECTURE.md#live-preview) starts with Team, a local invitation
form. Toolbar filters sample members and Components shows the size and state
matrix. Keep each example's data for the project session. Switching between
Draft and Published changes the styles and available sizes on the same inputs.
A new project has no comparison until its first publication.

Keep the preview mounted in an iframe. Use real examples shared with the
workshop. Start with a form containing Input Text, Select, Dropdown and Button,
a toolbar and a size and state matrix. The example, its field values, preview
theme, density and comparison target are session state. Changing which modes
the product offers or editing a binding in one mode changes the draft.
Review a saved revision and the draft with the same example inputs.

Compare repeated validation and full stylesheet replacement with updating
changed properties. Check the real form from input to paint, including an
open list. Keep the last valid preview visible and mark it stale when a
calculation fails. Keep full diagnostics off the drag path.

### Workspace design under review

The [service screens](https://www.figma.com/design/4JezMbVXQuxzN01tyTUHBT/?node-id=0-1)
show the Team example, theme and density switches, a contrast inspector,
publication review and recovery. Try a shared project header and two layouts.
Keep the example beside compact settings. Let the palette and its curves use
the full width when necessary. Returning must preserve the same example,
field values and active selection. Test both layouts before fixing navigation.

Distinguish autosaving the draft, explicitly saving an immutable revision
and publishing a selected saved revision. The review should identify the
published baseline, the candidate and any remaining draft edits. A restore
creates editable work. It cannot change a consumer's current revision.

### History and publication

**History** shows Draft above saved revisions and lists publication events
separately. Select a candidate and a baseline. Switch the live example
between them with the same inputs, theme and density. **Settings** shows
authored choices. **Impact** shows resolved changes and the known consumers
of those choices. Component coverage is still partial.

Preview, comparison, restore and publication require the same engine build.
History keeps revisions from other builds visible as archives with their
original published files. Opening an archive preserves the current preview.

**Save revision** keeps a named checkpoint with an optional description.
**Save and publish** saves first and opens the publication review. Review
always names the candidate, current publication and any draft edits left
out. Warnings allow publication. Blocking findings prevent it, including
existing failures. Unknown backgrounds remain separate. Only confirmation
can switch Published. Download the verified lock, CSS, Figma data and
manifest from the saved revision.

**Restore to draft** offers a checkpoint before replacing changed inputs.
The next save follows the latest revision. **Republish** can immediately
return distribution to previously verified files after running the checks
again. It leaves current design work in Draft. Neither operation deletes
history or changes project contrast policy.

## The workspace

Every project opens the same workspace. Its header shows the project's name, Stylos release, revision and draft status.

| Area of the current project | What belongs there |
| --- | --- |
| Overview | Published revision, pending changes and the last known versions in use |
| Foundations | The project's visual settings and their effect on real components |
| Components | Live examples, properties, states, anatomy, dependencies, usage, code and the link to the project's Figma component |
| Patterns | Recurring compositions such as forms, tables and filters |
| Playground | Screens and compositions to try across modes, sizes and densities |
| Documentation | Principles, rules and guidance for the selected release |
| History | Draft, saved revisions, comparison and publication history |
| Integration | Frontend installation, Figma library updates and agent access |

Storybook remains the development workshop. Studio and the workshop use the same examples and real Svelte components. Documentation can render those examples or use captures of them. A separate hand-written copy of component markup would need its own maintenance. Isolate the preview so a change to the project cannot make the editor itself unusable.

### Foundations

| Area | Choices and constraints |
| --- | --- |
| Colors | Palettes, semantic roles, bindings and themes. Check actual foreground and background pairs across states. |
| Typography | Families, weights, type scale, line height and case. Check font availability, text metrics and wrapping. |
| Scale | Set Regular M and the [Small or Large step](../tools/experiments/size-steps.md). Toggle XS, S, L and XL independently. M stays enabled. Keep the original measurements of retained sizes. Choose 90%, 100% (default) or 110% for [both icon levels](../ARCHITECTURE.md#icon-proportions). |
| Density | Keep Regular and optionally include Compact and Spacious. Show the Medium comparison table only here. Clicking a row and switching the preview mode change the same local selection. |
| Spacing | One [shared adjustment](../tools/experiments/spacing.md) from −3 to +3 in 5% steps for padding and gaps on both axes. Show the resolved pixels for available sizes. Preserve column alignment and check nested parts at the size limits. |
| Corners | Choose [Medium from 0 to 12 px or edit all five steps](../ARCHITECTURE.md#corner-radii). Show which families inherit Round and which have a fixed choice. Check keyboard focus and the list opened from a field. |
| Borders | Stroke widths and contrast across surfaces and states. |
| Elevation | Surface and shadow profiles in each theme. |
| Motion | Duration, easing and distance, including reduced motion and interrupted transitions. |
| Icons | Icon set, sizes and optical adjustments. |

A visual style can group these choices into a preset. Show which settings a preset changes and preserve deliberate project overrides. The release defines which choices are available. During migration, show which components support each choice.

### Family settings

Keep the active example when moving between Foundations and Families.
In Corners, switch to manual values to start with the five displayed
radii. Changing the project Round default affects only linked families.
In Families, show the effective Round switch for Button, Input and Tag.
Changing it sets a family override. Reset follows the project again.
Offer Shadow for Button and Input. Restoring Shadow restores each
treatment's normal behaviour, including shadowless variants.
Use Components to inspect the available sizes together.

### Colour editing

Studio owns the project, draft, history and publication. **Colors** is the reference for the editing experience inside **Foundations → Colors**. Editing a colour changes the same project draft as editing a size. Loading, saving and building a Stylos revision requires no separate Colors project, account, server or publication.

Open on **Palette**, followed by **Semantic** and **Special**. Keep the
selected cell and inspector when switching to the live example and back.
Editing starts in the displayed mode. Applying a change to both modes
requires an explicit choice. Show the scope next to the controls.

**Palette.** Keep the [Colors editor](https://github.com/arturtrifonov/colors) layout and the controls adapted from [Huetone](https://github.com/ardov/huetone). Show hue rows and numbered steps beside the inspector. Preserve the three Colors gamut fields in OKLCH and CIELCH. Each step has its own numeric input and a handle that moves vertically inside the coloured field. The field shows which colours are available at the other two channel values. Leave unavailable regions blank. Replacing these controls with line charts or detached sliders loses this information. Keep the original coordinates when showing a mapped sRGB preview. A continuous drag gives immediate feedback and counts as one undo action.

**Channel controls, 2026-12-30.** Studio implements the
interaction in Svelte. Each point supports pointer capture, arrow keys and
numeric entry. Escape cancels the gesture. Studio starts with
**Limit to sRGB** off. Enabling it preserves existing coordinates.
Dragging from an available colour stops at the first gamut edge. Hue
can have several separate runs. Typing an available value can reach
another run. With a row or both themes selected, each point stops at its
own boundary. The whole change uses one undo action.

Adding Brand copies a starting row. Move to Semantic to choose where to
use it. Keep a way back to the source swatch from each resolved colour.

**Group edits.** Use the [palette operations](../ARCHITECTURE.md#palette-edits) for sliders, curves and agent requests. A designer can copy the lightness of Indigo 700 across step 700, then adjust Blue 700 independently. Show which modes and cells changed, which reached a channel limit and which need sRGB mapping. Keep black and white out of bulk selections unless explicitly selected.

**Semantic colours.** Group roles by use and state. A designer can set Base and the five accent tones together for both modes or separately. Show the [binding](../ARCHITECTURE.md#semantic-colours-and-modes) behind each colour and allow a custom step, a fixed palette path or a reset. If Primary changes to Teal, an inherited step 700 becomes Teal 700, a custom step 600 becomes Teal 600 and a pinned Indigo 700 stays Indigo 700. Show the affected components and any skipped exceptions.

**Semantic layout, 2026-12-30.** Give each role one section with six
equal columns and captions above every swatch. Text starts with Base and
includes Secondary, Tertiary and Disabled. Background includes its own
Base, the accents, Secondary and Tertiary. A tone card opens a visual
palette chooser. Editing Text × Primary changes one role. Changing Primary
changes all roles that follow it.

Show the selected step and its actual row. The release supplies the initial
step. A role using Info 50 can change to Info 100 directly. Choosing a
specific swatch independently of Info is optional. Explain the effect
before the choice and show the result of restoring the release step.

The current [Button](components/families/button.yaml) and
[Input](components/families/input.yaml) contracts reference `text/disabled`.
The Disabled filter previews that token on the twelve disabled surfaces.
Each surface can be edited independently. Show both black and white
comparisons together for ordinary swatches.

**Special.** Show the same use across palette rows. Editing the shared
step changes every row using that template, including future rows.
Show fixed sources such as Base on disabled surfaces explicitly.

**Live contrast.** Recalculate the selected pair as the designer moves a slider or changes a binding. Show the affected text and surface together in context. A translucent pair needs a known background before the editor can give a ratio. Keep this feedback available throughout editing, independently of publication checks.

**Project contrast settings.** Give AA and AAA separate controls with three choices each.
Suppress notifications, warn or block publication. Start with AA warnings and AAA silent.
A ratio of 5 for ordinary text passes AA. Choosing an AAA warning lets the project publish,
while choosing an AAA block keeps the old publication in place. Keep both readings visible
in the inspector even when notifications are off. Show missing context separately. Compare
with the published revision and offer a nearby passing palette step for manual review.
The [local commands](../tools/README.md#contrast-policy) expose the same choices.
Studio saves the policy with the draft version and keeps it outside revision inputs.
The report runs when opened. Publishing from Studio belongs to step 5.5.

**Import.** Accept `stylos-color-changes` versions 1–3 against the release
fingerprint. Validate the original values and the complete merged draft,
including authored coordinates. Preview each affected mode and its current
and proposed values. Unsupported themes or fields stop the import.
Apply only listed changes as one undoable edit. Preserve unrelated work
and the original file.

The revision's `configuration.colors` holds the editable palette by mode, authored colour coordinates where supplied, tone choices, semantic bindings, special scale choices, focus and opacity. The engine resolves each mode from these choices. Version 2 preserves explicit choices even when they match the default. Review inferred bindings when [upgrading an older draft](../tools/README.md#local-project-revisions). The first version supports light and dark. Keep the inspector selection, grayscale preview, undo history and computed contrast readings local to the editor. An importer must report unsupported data before changing a project.

## Publication and updates

1. Save against the expected revision so a stale tab cannot overwrite another edit. Saving a draft or revision leaves the published version alone.
2. Build and validate the selected revision before publishing it. Record the project ID, revision, exact Stylos build, data format versions and checksums of the results. A failed build leaves the previous publication available.
3. The CLI checks compatibility and writes the revision to `stylos.lock.json`. The product builds offline. Check its generated styles against the result from publication.
4. The plugin checks the data format, previews the changes and updates the project's library in place. Record the applied revision only after verification. A second run should find no changes. Report an interrupted update as incomplete.
5. Applying to a file, publishing a Figma library and accepting updates in design files are separate actions. Show when the file was last checked. Where no report exists, show its state as unknown.
6. Keep earlier revisions available. Check compatibility and instance preservation before applying an earlier revision, especially after renames or removals.

### Connect

Open [Connect](../apps/studio/README.md#connect) in a project. Give each
consumer its own revocable token and the same project URL. The manifest
identifies the current publication. Clients fetch the numbered files,
check the identity and hashes, and decide when to apply them. Studio can
tell which credentials exist. A download alone says nothing about which
revision a product or design file has adopted.

### Frontend adoption

Follow the [package guide](../packages/ui/README.md#connect-a-product-to-its-project).
A product chooses its own update time. Check the installed revision and
Published with `npx stylos status`, then use `npx stylos pull` or select
a numbered publication. Switching one product back leaves Studio and other
consumers alone. Commit the lock for offline use. The CLI checks the exact
build and both lock and CSS digests before replacing it.

### Connect a Figma library

The developer account maintains [Stylos — Design System](https://www.figma.com/design/SerCLX6cI7yzAO9Pt6Qurh?node-id=7-2).
The published `stylos` project supplies its settings and the initial settings
of every new Studio project. After publishing, open the original, run
[Stylos Studio](https://www.figma.com/design/SerCLX6cI7yzAO9Pt6Qurh?try-tool-resource-content-id=e3cd76b5-cdaa-4962-856e-5e4108e326ea&try-tool-resource-type=gen_tool)
and apply the new `figma-library.json` from Connect or History. Preview
again and record the applied revision. Keep using the same plugin ID.

For a new project, duplicate that file. The copy contains its own variables,
aliases, modes, styles and components. Use it as supplied or run the same
plugin in the duplicate with your own project's published file. For a
library created with the [desktop plugin](../apps/figma-plugin/README.md#connect-a-template-copy),
use a project URL and read token. A single apply updates the entire copy.
Publish that library to use it in other files and accept later updates
in the consuming designs.

On 1 January 2027 we connected the original to `stylos` r2 using a download
verified against Studio Connect. A fresh preview found no changes across
954 variants. The eight cover examples kept their instance and main
component IDs and text. A new duplicate offered project selection and
accepted r2 as an independent installation in the same account.

The source revision identifies the template. The copy records its project
and installed revision independently. The initial connection refreshes
local IDs even for sizes omitted by the project. Later changes keep
instance overrides and retained variants. Swappable monochrome icons
supply the silhouette. Their containing frame masks a layer bound to
the component colour. No separate icon file or icon page is involved.

### Figma template experiment

These results cover the earlier two-file installation. The
[single-file native check](../tools/studio/e2e/README.md#native-run)
is tracked separately.

On 31 December 2026 we used Duplicate on each of two published files in
one Figma team. The local instance stayed linked to its copied main component.
The added Foundations library disappeared from the copy's enabled libraries.
All four external references kept their original keys, including after Add
to file enabled the new Foundations. The duplicated assets had new keys.

| File | Result |
| --- | --- |
| Original | Blue button, 8 px radius, blue stroke and yellow dot. |
| First copy | Plugin API rebound the fill and all four corners, assigned the new stroke style and swapped the nested indicator. The existing instance became green with a 20 px radius and a white square. |
| Control copy | Rebinding also worked with the original library unpublished and the replacement absent from enabled libraries. Figma offered a subsequent variable update. Accepting it changed the radius to 12 px. |

The instance kept its ID and custom text in both copies. New imports by
original key failed during the control test. We restored the original
publication afterwards.

The full-library check used the same account and a private test plugin with
the data from r2 bundled locally. Duplicate kept the plugin metadata. The
installer rebound all five size modes, variable references and effect styles
in 12 sets with 954 variants. An instance kept its ID, custom text and icon
switch. A separate design imported the button after the source libraries
were unpublished.

On 1 January 2027 the clean template passed verification on its first apply.
We checked all 35 Dropdown labels against the rendered text, including the
hidden Back slots, and all seven private marks against their frames. Opening
the plugin in the renamed Foundations copy refreshed its saved name in
Components. Cross-account access, Community copies and the hosted download
remain separate checks. See the
[installation design](../ARCHITECTURE.md#installing-a-figma-library).

The invitation check on 1 January 2027 used the same account and two
published exports from a local Studio project. On the first page Figma
reported no updates. Comparing against the new publication before accepting
the other pages originally offered 20,041 property changes. The plugin now
stops on the stale variable references in both directions. After acceptance
it records the revision without redrawing the components. Figma still
requires publication of the updated sets.

An external person_add swap reset the mask flag on the icon instance.
Moving the mask to the containing frame preserved the silhouette. In the
separate design the icon matched the label in Light and Dark at 22 px
and 26 px. The panel showed Spacing from 0 to +2 and back to 0.
In both directions the design changed only after acceptance. The same
eight instances kept their main keys, edited labels and icon swaps after
the return to A, including after both test libraries were unpublished.

## Agents

**Planned for [step 9](../PLAN.md#transition-to-stylos-studio), agreed
1 January 2027.** Agents provide another way to work with Studio once the
editor and both libraries work independently. Keep the project contract,
calculations and diagnostics usable without a particular interface.

### Configure a project from a reference

Given a design, screenshot or brand guide, identify the palette, semantic
roles, typography, geometry and family treatments. Fit these observations
to the choices the release supports. Apply a candidate configuration to
a draft, inspect diagnostics, render representative components and compare
them with the reference. Refine the settings and explain remaining
differences, including unsupported details. Preserve the result as a
reviewable revision. Publication remains a separate action.

### Build a product with the installed library

Ship a machine-readable catalogue with the release. Combine it with the
installed project's lock file and, when available, its Figma mapping.
Expose supported properties, composition rules and examples shared with
Workshop. An agent should be able to build and check a form without the
Stylos source repository. Start with CLI queries returning JSON. An MCP
adapter can later expose the same operations.

Skills explain the workflow. The catalogue supplies version-specific facts. An agent building a product uses the published components. An agent maintaining Stylos changes the source contract, recipe or platform behaviour and runs the corresponding checks.
