# Engine checks and editing measurements

Run from the repository root with the workspace dependencies installed.

```sh
npm run ui:generate
npm run ui:build
npm run engine:check
npm run engine:bench
```

The last command is optional. Set `CHROME_BIN` to the Google Chrome or Chromium executable
if `google-chrome` is absent from PATH. Both commands use a temporary package installation
and a fresh headless browser profile. The generated page is local and self-contained.
The browser reads the production bundle, release JSON and scenario inputs. The offline
generator reads its own release inputs from the packaged files. No running Studio service,
Figma account or network request is needed.

The check also mounts [a generated Input form](InputForm.svelte) in Chrome.
It verifies fieldset and read-only behaviour, validation restoration, opening
and dismissing the list with keyboard events, focus after clearing, submitted
values and native form reset. Button Icon submits the form and supplies its
name as a tooltip on focus. Button resets the form. The benchmark skips this fixture.

## What must agree

[The runner](run.mjs) executes [the same edits](scenarios.mjs) independently in Node,
the installed generator and Chrome. Each edit declares its starting configuration.
There are 18 checkpoints.

- Open the three [example revisions](../../apps/example/README.md).
- Pin the inherited primary fill, switch Primary to Teal in dark mode only, release the pin.
- Lower button contrast and reset the binding.
- Increase spacing, then exercise a different anchor, size progression, density subset and icon scale.
- Enable Round with Input pinned to the scale and Button and Input shadows off.
  Check elevation and focus separately on all four fields. Try a manual
  scale and rounded Input. Increase the anchor with project Round enabled.
- Rotate the numbered palette, edit a cell, apply a chroma curve, introduce a hue and reopen
  the serialised draft in a fresh engine.

Compare full resolved snapshots, preview, selected pair, contrast report, dependency queries,
findings, changes and CSS. Final values and decisions are exact. A tolerance of 1e-12 applies
only to intermediate RGB and LCH numbers and unrounded ratios. Hue uses turns as its unit.
During the palette rotation, Slate 975 dark produced 254.8576843310654° in Node and
254.857684331062° in Chrome. The difference is less than 1e-14 turns. The HEX,
CSS and check outcomes agreed. The comparator never changes a value in the engine.

[Independent expectations](scenarios.mjs) include medium heights of 40 and 34 px,
unchanged table padding across sizes, a binding-only change and the 10.19 to 2.80
contrast drop. Chrome applies the generated token sheet and built component CSS. It checks
Button height, padding and background plus eleven component radii in both themes.
A tall Text Area and a Button use the same Round in all fifteen size and density combinations.
Chrome measures the square Button Icon and its centred glyph in every available size and density. Node checks
[Figma library data](figma.mjs) including palette and semantic variables, opacity,
component references, size and density links and elevation layers. This check ends
before the plugin writes a Figma file.

CI runs `engine:check`. On a mismatch, use the displayed checkpoint and property path
or CSS line to reproduce it. Run `node tools/engine/checks.test.mjs` for the comparator,
independent expectation and synthetic workload tests.

## Measurement protocol

Run `engine:bench` separately on an idle machine. It writes `build/engine-benchmark.json`
with the release fingerprint, environment, case counts and median and P95 in milliseconds.
Only correctness blocks CI. Compare repeated runs on the same host before attributing
a timing change to a patch.

[The benchmark](benchmark.mjs) moves the OKLCH lightness of dark Indigo 700 from
the same initial revision for every sample. The release, engine, baseline inspection
and package loading are outside the timed interval. The standard workload has 20 warm-up
passes and 100 measured passes. Larger fixtures have 5 warm-ups and 30 measured passes.
P95 uses nearest rank. The median averages the middle two samples for even counts.

| Workload | Resolved colour roles | Declared component contrast cases before expansion by theme and size |
| --- | ---: | ---: |
| 1× | 320 | 309 |
| 5× | 1,600 | 1,545 |
| 10× | 3,200 | 3,090 |

Additional groups copy the release's authored roles, templates and component cases
under distinct names. Geometry, the base palette and the browser page stay the same.
These runs measure growth of the calculation and its data. They do not model thousands
of DOM elements or simultaneous users.

- **Live** includes the edit, validation, resolution, preview values and selected contrast pair.
- **With CSS** extends live through stylesheet generation. **With layout** in Chrome also
  replaces the stylesheet and forces style and layout on one medium Button in the dark theme.
  This excludes paint, animation and editor UI.
- **Contrast** runs all pairs from an already resolved snapshot. **Index** builds the query
  index including its checks. **Diagnostics** includes the index and reading all findings.
- **Compare** starts with a prepared baseline and a new resolved snapshot. It includes
  indexing the second snapshot. Each total is timed directly. The intervals overlap.

## Recorded run and decision

27 December 2026, build `57769150dd802fbd1edf1089bebfc7d89dcb16590294982365d8979ef4ca70c4`.
Linux x64, Intel Core Ultra 5 325, Node.js 24.21.0, Google Chrome 156.0.8078.47
headless. Offline uses Node.js with the installed package. The table shows the last
of three local runs. Each cell gives median / P95 in milliseconds, rounded to one
decimal. A dash means that the environment has no browser layout.

| Runtime | Live | With CSS | With layout | Index | Diagnostics | Compare |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Node 1× | 7.2 / 7.6 | 10.5 / 13.7 | — | 12.8 / 14.6 | 13.5 / 15.4 | 14.4 / 15.4 |
| Node 5× | 32.4 / 35.8 | 43.8 / 52.5 | — | 48.3 / 54.4 | 51.7 / 58.6 | 75.1 / 93.9 |
| Node 10× | 68.2 / 74.1 | 90.5 / 100.6 | — | 96.2 / 132.4 | 102.8 / 138.9 | 147.1 / 190.8 |
| Offline 1× | 7.3 / 11.6 | 10.7 / 15.1 | — | 9.9 / 15.3 | 10.7 / 16.0 | 15.2 / 19.9 |
| Offline 5× | 31.1 / 35.7 | 42.9 / 49.6 | — | 46.9 / 53.6 | 50.4 / 56.8 | 73.3 / 96.9 |
| Offline 10× | 68.9 / 76.1 | 91.0 / 100.3 | — | 96.6 / 133.5 | 105.2 / 140.0 | 145.6 / 194.5 |
| Chrome 1× | 15.1 / 23.2 | 24.1 / 33.8 | 25.8 / 35.6 | 15.4 / 28.3 | 16.6 / 29.4 | 32.9 / 39.4 |
| Chrome 5× | 43.3 / 50.1 | 64.7 / 71.7 | 71.3 / 78.7 | 81.7 / 97.6 | 85.4 / 100.7 | 123.5 / 134.1 |
| Chrome 10× | 104.0 / 112.3 | 153.2 / 163.1 | 164.8 / 175.4 | 175.7 / 203.3 | 185.9 / 214.2 | 305.5 / 323.5 |

### Repeatability and provisional targets

These are P95 times in milliseconds for the standard project in Chrome. The first
run preceded the addition of the combined diagnostics timer. All three used the
same editing operation and single-button preview.

| Operation | Target | Run 1 | Run 2 | Run 3 |
| --- | ---: | ---: | ---: | ---: |
| Live | 8 | 5.7 | 22.1 | 23.2 |
| With layout | 16 | 10.9 | 34.7 | 35.6 |
| Index | 50 | 9.4 | 25.2 | 28.3 |
| Diagnostics | 100 | — | 25.9 | 29.4 |
| Compare | 100 | 10.6 | 38.2 | 39.4 |

**The standard preview missed the 16 ms target in two runs.** These figures include
style and layout for one button only. In the last run, P95 for editing the cell alone
was 17.5 ms, resolution was 9.8 ms and generating CSS alone was 12.0 ms.
Most of the work was already complete before layout. Host scheduling and browser
optimisation were not controlled. The measurements do not identify a single cause.

**Keep the shared resolver and defer index construction during a drag.** At the current
size, indexing, diagnostics and comparisons meet the provisional targets when requested
separately. They consume too much time to run on every pointer event. At 5× and 10×
even a single edit exceeds the live target in every run.

Before connecting Studio sliders, profile the validation shared by `editPalette` and
`resolve` and compare whole-sheet replacement with updating the changed properties.
Coalesce pointer events and measure the real form from input to paint. Recheck parity
after each experiment. Consider a worker or incremental calculations if the measured
cost still warrants their extra state and invalidation logic. No cache, alternate
calculation path or worker was introduced in this step.
