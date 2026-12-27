# Geometry matrices for Studio

Working proposal for step 2.3. Run `npm run geometry:playground` and open the printed
path. The self-contained page works offline. Each chapter pairs an adjustable example
with its matrix and calculation. Switch chapters to inspect the same project choices.

| Chapter | Playground fragment | Contract question |
| --- | --- | --- |
| [Heights and proportions](heights.md) | `#heights` | Which dimensions move with a size or a density? |
| [Internal spacing](padding.md) | `#padding` | How does one project adjustment preserve distinct roles? |
| [External intervals](gaps.md) | `#gaps` | How do horizontal and vertical neighbours move together? |
| [Nested geometry](nesting.md) | `#nesting` | Which edge owns the alignment of a compound control? |
| [Library output](output.md) | `#output` | What reaches an instance after generation? |

Run `node --test tools/experiments/geometry.test.mjs` to check the proposal.
[The loader](geometry.mjs) reads the release. [The resolver](matrix.mjs) is pure
JavaScript shared by the tests and the generated document. The previous prototype
allowed local overrides. This one rejects them.

The playground uses the existing height, font and spacing calculations. The new
bindings, paired spacing shifts and output windows are experimental. It does not
change any published project, component API or registry entry. The current release
remains the reference for comparing differences.
