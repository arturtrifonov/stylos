# @stylos/engine

Private TypeScript workspace for the [shared calculations](../../ARCHITECTURE.md#shared-calculations).
The entry point has no runtime dependencies. The release builder supplies data, and the caller owns the draft.

```ts
import { createEngine } from "@stylos/engine"
import type { SystemDefinition, ProjectConfiguration } from "@stylos/engine"

function preview(definition: SystemDefinition, draft: ProjectConfiguration) {
  const engine = createEngine(definition)
  return engine.resolve(draft)
}
```

Create one engine per release build and reuse it across drafts. The [Node loader](../../tools/lib/engine-inputs.mjs)
prepares the definition from the release. Only `inputs.definition` needs to cross a JSON boundary
for calculation. The revision reader checks compatibility before handing over a saved configuration.

Call `previewOf(system)` on the resolved result to inspect heights, geometry, colours, foundations
and effects. The [output adapters](../../ARCHITECTURE.md#output-adapters) work independently.
The CSS adapter also accepts JSON metadata for naming and provenance. The Figma adapter takes
release recipes and icons. Neither format is part of the project configuration.

The engine checks structure, allowed choices, palette completeness, coordinate ranges,
agreement with HEX previews and per-mode references. It returns an independent result with the system identity,
settings in release order, saved colour choices, resolved semantic colours and geometry.

Use `scale.sizes` to select public sizes by release name. Any selection
must include `medium`. Omit the field for all sizes. Index each resolved row by
`system.geometry.sizes.indexOf(size)`. Medium can have a different index in
each project. The ladder retains every release position. The optional
`scale.spacing` applies −3 through +3 steps of 5% to each distance after
density selection, rounded to whole pixels with a minimum of 1 px.

[Colour calculations](../../ARCHITECTURE.md#colour-calculations) work without a release definition.
`rgbFromHex` and `hexFromRgb` use encoded sRGB channels from 0 to 1. `toCoordinate` returns
OKLCH or CIELCH. `projectColor` preserves the input alongside the display RGB, HEX, opacity
and gamut status. `composite` takes the foreground first and retains partial opacity. Supply
the final visible RGB to `relativeLuminance`. See the [remaining steps](../../PLAN.md#colour-calculations).

Run `npm run check -w @stylos/engine` to check the types. Run `node tools/lib/engine.test.mjs`
for the portable bundle and project isolation checks. The installed UI package carries compiled
JavaScript from this same source.

After building the UI package, run `npm run engine:check` to replay the same edits
in Chrome, Node.js and an isolated installation of the package. Run
`npm run engine:bench` separately to [measure editing and inspection](../../tools/engine/README.md).

## Queries and diagnostics

Create a reader with `engine.queries(resolved, { policy, backdrop })`. Both options
are optional. Pass the engine's resolved result or its JSON round trip. Create a new
reader when the draft changes. Its index is local to the snapshot. All five operations
return plain data and report coverage.

| Operation | Result |
| --- | --- |
| `inspect(id)` | One `node` with its value, source IDs, and binding or context where applicable. Unknown IDs throw. |
| `trace(id)` | Upstream `nodes`, starting at the selected address. Read each node's `sources` to reconstruct the branches. |
| `dependents(id)` | The selected node followed by the reachable consumers, each once. They may keep their values after an edit. |
| `compare(after)` | A second resolved result from the same build yields `changes` grouped by address and separate `diagnostics` changes. Each has `before` and `after`. A missing side is null. |
| `diagnose()` | Raw `findings` with evidence, expected condition, action and target ID. Trace the target for the cause. |

### Addresses

| Example | Meaning |
| --- | --- |
| `dark/tone/primary`, `dark/palette/indigo/700` | Tone selection and palette cell in one mode |
| `dark/color/surface/bold/primary/default` | Resolved HEX and alpha, selected binding and sources |
| `light/template/text/special/{hue}` | Shared binding for generated special text roles |
| `dark/effect/elevation/2` | Ordered layers with semantic colour and measurement dependencies |
| `scale/anchor`, `scale/sizeStep` | Regular M and the distance between sizes |
| `scale/sizes` | Enabled sizes in release order |
| `scale/spacing`, `regular/space/800` | Project spacing adjustment and one named distance |
| `regular/medium/component/button/padding` | A component property at one density and size |
| `regular/medium/row/object/padding/1600` | The row selecting a spacing step for this size |
| `contrast/` followed by a contrast result ID | Measurement, applicable sizes and checks for a use |

Use the returned IDs to navigate. Component colour uses carry the part, state and
other choices in `context`. Coverage is partial. `colorComponents` lists the uses
compiled from contrast contracts by component. `geometryFamilies` lists the groups
in the geometry contract. These sets use different identifiers. A traversal that
returns only its starting node has no known consumers within this coverage.

A change can include both `value` and `binding`. Pinning an inherited colour
to its current palette cell changes just the binding. A new palette row adds
addresses (`added`). Omitting a density removes addresses (`removed`).
Both snapshots use the same contrast policy and backdrop. A finding disappearing
can mean that a check is no longer present. Verify a passing check before reporting
a fix. Findings include muted checks. For publication use the existing contrast report,
which groups notices by use. Structural errors in draft input still fail resolution.

## Editing a palette

`engine.editPalette(configuration, edit)` accepts a plain [PaletteEdit](src/colors/palette.mts).
It validates both the input and result. Keep the starting configuration for the whole drag,
preview each edit against it and commit the final returned configuration once.

| Edit | Effect |
| --- | --- |
| `edit` | Select explicit paths, rows with an optional inclusive step range, steps across rows or all numbered colours with optional row exclusions. Specify one or both modes. |
| `addHue` | Duplicate a numbered row with both modes and its original coordinates. |
| `addStep` | Insert a numbered step into every row in both modes. Step 725 is a quarter of the way from 700 to 800. |

Use `color` for a HEX or LCH replacement. Channel operations take an explicit space and
channel. Use `set`, `shift` or `scale` for a constant, offset or factor. A factor of 0.85
reduces chroma by 15%. Use `copy` to take one channel from a cell or `copyRow` to match
steps with a source row. A `curve` sets or shifts that channel between ordered pairs of
step and value. `fitSrgb` accepts mapped previews. `reset` restores the release value or
the value in a supplied configuration.

The result includes the new `configuration` and lists keyed by mode and path, such as
`dark:indigo/700`. `changed` includes coordinate-only changes. `outOfGamut` lists changed
cells whose display needs gamut mapping. `limited` identifies relative adjustments clipped
to a channel limit. See [palette tests](../../tools/lib/palette.test.mjs) for worked cases.

## Editing semantic colours

`engine.editSemantics(configuration, edit)` validates a group as one operation. It returns
a new configuration, resolved semantics and skipped cells. Choose one or both modes for
each edit. A tone is either one shared hue or a pair with `light` and `dark` values.

| Operation | Meaning |
| --- | --- |
| `tone` | Select a numbered hue for Base, Primary, Info, Success, Warning or Danger. |
| `bind` | Set a role to `tone/600` to follow its tone at step 600, or `palette/teal/600` to pin it. Use `palette/{hue}/600` for a special template. |
| `shift` | Move named paths by a count of lighter or darker steps. Skip fixed and custom choices unless `includeOverrides` is true. |
| `copySteps` | Copy matching slots between tones, protecting destination overrides by default. |
| `opacity` | Set a value from 0 to 1 or restore `inherit` for shadows or `focus/primary`. |
| `reset` | Restore the inherited binding and opacity in the chosen modes. |

`resolve(configuration).semantics` contains roles, expanded special colours, templates and
focus. Each resolved colour carries its palette path, value, alpha and binding source.
`migrateV1` returns the upgraded configuration and lists of assumed inherited and fixed
bindings. File identity and build checks belong to the [revision reader](../../tools/lib/revision.mjs).

## Contrast

`engine.analyze(configuration, policy, backdrop)` returns results, the applied policy,
notices and a publication decision in `blocked`. Policy defaults to AA warnings and
silent AAA. Supply optional `light` and `dark` backdrops when the surroundings are known.
Each applicable check carries a minimum, status and source. Inspect both levels.

- `contrastPair(system, mode, pair)` takes foreground, background, use and optional backdrop.
  Choose a HEX, a layer, a palette reference or a semantic role. A null background exposes
  the backdrop. Uses are `text`, `largeText`, `nonText`, `conditional` and `info`.
- `paletteContrast` varies the foreground or background across palette paths.
  `nearestContrastStep` searches the same row for the requested level, preserving opacity.
  It returns null without a usable alternative. Neither operation changes the project.
- `contrastReport(results, policy)` reapplies settings without resolving the system again.
  `compareContrast(before, after)` compares result arrays by use and level. It reports new,
  existing and fixed failures and identifies cases still needing context. Removing a use
  or losing the backdrop does not count as a fix.

## Component families

SystemDefinition v10 stores every registry ID in exactly one family, including
singletons. Inspect `definition.families` for member names, declared settings
and model coverage. Call `engine.component(id, input)` for Input Text, Select,
Button or Button Icon. Other members report missing model coverage.

The optional input supplies active `states` and an `axes` object keyed by
contract properties. Fields accept `filled`, Select also accepts `clearable`
and buttons accept `focused`. The result gives a stable variant key, resolved
axes, available parts and property keys. Optional slots still need content.
For example a disabled Select ignores hover, suppresses validation and omits
both interactive adornments. For both buttons, `appearance` supplies the shared colour roles and normal
shadow. Keyboard focus is an independent part, available while enabled.
Use `component/Button Icon/outline/shadow` to inspect Outline elevation.
A target below 24 px produces a geometry warning to check spacing.
For fields, `appearance` includes the resolved
validation, Label state, mark, colour roles and shadow. Pass a resolved
system as the third argument to `engine.component` to include project
shadow suppression. Omission uses the normal elevation. Inspect
`system.families` for resolved styling. Trace `component/Select/shadow`
or `component/Input Text/shadow` for the normal shadow's setting and active
elevation sources.
See [draft settings and migration](../../tools/README.md#family-settings).

## Corner radii

The optional [draft setting](../../tools/README.md#corner-radii) chooses an index
in `cornerScales` or a manual row. Read the resulting fixed tokens from
`system.foundations.radius`. In `system.corners.components` a numeric value
is constant. A string identifies a row in `geometry.byDensity[mode].rows`.
Trace `regular/medium/component/button/radius` to see the family choice and
the actual size sources. A family pinned to the scale has no dependency on
`corners/round`. Inspect `families/Button/corners` for explicit intent.
Custom components can use `object/round` or `element/round` regardless of
the current family setting.

## Scale and density

The project selects `scale.anchor` (Regular M) and `scale.sizeStep` (`small` or
`large`). The release supplies seven final Object sizes per pair in
`geometry.objects`. The engine selects five consecutive positions for each
density and derives the other rows from those sizes. See the
[full table](../../tools/experiments/size-steps.md).

The optional draft fields
`scale.spacing` (integer −3 through +3) and `scale.iconScale` (90, 100 or 110)
use the same choices as the compact settings. Defaults are 0 and 100. At 100%, the two icon
levels use 55% and 45% of Object size.

`engine.resolve(configuration).geometry` includes the shared ladder, size order,
row definitions, component bindings and the requested densities. Each entry
in `byDensity` contains named distances and arrays in canonical size order.
For example, `byDensity.regular.components["button/icon"]` names the source row
and gives its values for XS through XL. Contrast reads resolved text rows.
The same result supplies the CSS and Figma projections.

### Spacing

`spaceScale(definition, anchor)` fits the release's ordered spacing steps together
at a base size. The result includes the remaining allowed values above the last
named step. `spaceAt(scale, position, density, spacing)` looks up a zero-based
position with two signed offsets. A missing upper value returns `undefined` for
the caller to diagnose. The neutral project shift is zero. The [playground](../../tools/experiments/README.md)
uses the same lookup with a single shift for all spacing.
