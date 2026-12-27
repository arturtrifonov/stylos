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

The shared engine fits the spacing ladder used by the existing generators.
Project spacing controls, icon comparisons, derived menu alignment and size
windows are available in this playground. The published project format and
component APIs remain unchanged.
