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
This [5.4 editor](../../docs/studio.md#colour-editing) builds a local
sample from the default project and uses Studio's session, slider,
engine and component preview. Reload to discard all changes. The sample
has no connection to the hosted project or publication.

1. In **Palette**, copy Indigo with **Add row**. Name it Brand, select
   **Whole row** and drag a Hue point. Edit any step directly on its
   Lightness, Chroma or Hue field or in the numeric strip above it.
   HEX always edits the selected swatch.
2. In **Semantic**, find the Primary column. Under Bold set Hover to 600
   and choose a direct palette swatch for Active. Edit Primary in Tones
   and choose the Brand ramp.
   Check Text and the Bold states. Filter by Disabled to compare the
   shared text on every surface, then open **Preview**. Try Undo.
3. In **Special**, change the Bold Default step. Inspect the same column
   across several rows. Reset the template.
4. Open **Preview**, enter an address in Team and choose **Back to colors**.
   Reopen **Preview** without changing a setting. Team should appear
   immediately with the address intact. Try switching themes while the
   preview is hidden and verify the new theme on return.

The [Studio field](../../apps/studio/src/colors/ChannelField.svelte) implements the Colors
interaction with Svelte, pointer capture, keyboard controls and a numeric
strip. The [edit handler](../../apps/studio/src/colors/channel-edit.mjs) uses Studio's slider
session and the engine's palette operations. The worker and the optional
sRGB limit share the [same gamut test](../../apps/studio/src/colors/gamut.mjs) using the
engine's conversion functions. The [Huetone notice](colors/LICENSE.huetone)
remains with the experiment for the original reference material.

Try **Limit to sRGB** on Indigo 700. Drag Chroma above the colour field,
then undo. Turn the limit off and repeat to inspect the mapped swatch.
The switch never rewrites an existing out-of-gamut point. If an axis has
no available value, reduce Chroma first. Run
`node --test tools/experiments/colors/*.test.mjs` to check both spaces.

Disabled samples measure the text token on each corresponding surface.
Regular text samples compare both white and black backgrounds. Surface
samples compare both text colours.
Import and contrast policy changes in the sample last until reload.
Use Studio to save them in a project.
