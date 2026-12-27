# Icon proportions

[Geometry playground](README.md) · `#icons` · [Decision](../../ARCHITECTURE.md#icon-proportions)

Change the two sliders independently. The top row uses the current release
proportions. The bottom row uses the project settings. Both use the same
size, density and spacing. The table shows the project across all kept sizes.

1. Resolve the Object size for the selected position, including density.
2. Multiply it once by each percentage. Pick the nearest allowed positive
   even size for each result. A tie goes to the larger size.
3. Use Main for a primary Object icon. Use Small for both a secondary Object
   icon and an Element icon. The examples show Add in Button, Clear in Input
   and Edit in Tag. The Icon component is itself a Primitive.

| Base 40 px, step 20% | Object | Main 55% | Element | Small 45% | Primitive |
| --- | ---: | ---: | ---: | ---: | ---: |
| Compact XS | 20 | 12 | 12 | 10 | 10 |
| Regular M | 40 | 22 | 26 | 18 | 18 |
| Spacious XL | 64 | 36 | 40 | 28 | 28 |

At Regular M, moving Small to 40% gives a 16 px clear mark and a 16 px Tag
icon. The Primitive stays at 18 px and the main icon at 22 px. The example
uses the registered Stylos drawings. The slider ranges of 50–65% and 40–50%
are for exploration. At Compact XS, 40% can produce an 8 px mark.

The release uses 64% for Main and 45% for both Small bindings. Its 26 px
main icon makes a [one-line menu row](nesting.md) 38 px tall at Regular M.
At 55%, the 22 px icon reduces that row to 34 px with the same 6 px padding.
At the edge of a button the optical correction reduces the 22 px footprint
to 20 px while keeping the drawing at 22 px. Neither proportion defines the
interactive hit area. Check legibility and menu geometry before adoption.
