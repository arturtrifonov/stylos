# Geometry matrices for Studio

Step 2.3 experiment with one shared spacing scale. Run `npm run geometry:playground` and open the printed
path. The self-contained page works offline. Each chapter pairs an adjustable example
with its matrix and calculation. Switch chapters to inspect the same project choices.

| Chapter | Playground fragment | Contract question |
| --- | --- | --- |
| [Heights and proportions](heights.md) | `#heights` | Which dimensions move with a size or a density? |
| [Shared spacing](spacing.md) | `#spacing` | How do fields, buttons, columns and gaps move together? |
| [Icon proportions](icons.md) | `#icons` | How does a single scale change icons at both levels and the slot passed to Button Inner? |
| [Nested geometry](nesting.md) | `#nesting` | Which edge owns the alignment of a compound control? |
| [Library output](output.md) | `#output` | What reaches an instance after generation? |

Run `node --test tools/experiments/geometry.test.mjs` to check the proposal.
[The loader](geometry.mjs) reads the release. [The resolver](matrix.mjs) is pure
JavaScript shared by the tests and the generated document. The previous prototype
allowed local overrides. This one rejects them.

The playground and both generators use the same engine for sizes, project
spacing, size selection and icon scale. The derived menu guide remains a local
experiment. Project settings are described in the [tools guide](../README.md#scale-and-density).

## Studio colour editor

Run `npm run colors:playground` and open the printed loopback address.
This [5.4 proposal](../../docs/studio.md#colour-editing) builds a local
sample from the default project and uses Studio's session, slider,
engine and component preview. Reload to discard all changes. The sample
has no connection to the hosted project or publication.

1. In **Palette**, copy Indigo with **Add row**. Name it Brand, select
   **Whole row** and adjust Hue. Select a point on a graph to change steps.
   HEX always edits the selected swatch.
2. In **Semantic**, select Primary. Set Hover to 600 and pin Active. Choose
   Brand as the palette row. Check Default, Hover, Active and Disabled,
   then open **Preview**. Compare the other theme and try Undo.
3. In **Special**, change the Bold Default step. Inspect the same column
   across several rows. Reset the template.

The contrast sample uses white or black text on the opaque palette swatch.
Import, project policy, complete contrast diagnostics and persistence
remain part of the production work.
