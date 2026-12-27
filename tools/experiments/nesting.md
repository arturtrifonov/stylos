# Nested geometry

[Geometry playground](README.md) · `#nesting`

A field and its menu share one inline content guide. This example assumes their
outer edges coincide, a single text line, and no leading icon. The panel includes
its stroke in its footprint. The field already compensates its stroke.

| Measurement | Derivation | M Regular, 40 px |
| --- | --- | ---: |
| Content guide | Field row starting at 1000 | 12 |
| Panel edge, including stroke | Shared row starting at 300 | 4 |
| Panel padding inside the stroke | Panel edge minus stroke | 3 |
| Option inline padding | Guide minus panel edge | 8 |
| Option block padding | Shared row starting at 500 | 6 |
| Single-line option height | Object icon plus twice block padding | 34 |
| Text inset beside the icon | Half the difference of icon and text sizes | 2 |

The table uses the Object icon at 55% and a 100% project scale. The release’s 26 px icon gives
a 38 px row and a 4 px text inset at the same spacing. After rounding, the stroke, panel padding and option padding must add up to
the field guide. Compute the remainder once. The result can differ from a
named spacing step. It represents the remaining room inside a parent.

The previous independent panel and item rows miss the field guide in 152 of
270 contexts before the border is counted. Counting the 1 px panel stroke
gives 186 mismatches. These are comparisons of calculated edges, not measured
screenshots. Changing this relationship would intentionally alter current
output and requires a release decision.

Check that the panel can contain its stroke, the row can accommodate the icon
correction, the text inset is nonnegative, and block padding stays within
the inline padding. At the smallest setting a panel may have no padding inside
its stroke. Inspect this case visually before choosing the final profiles.

The list recipe currently reuses its padding for the option gap. Adopting this
model would require separate bindings in the CSS list, its scroll height limit
and the Figma content slot. Focus, leading icons, wrapping, multiple text lines
and scrollbars require separate integration checks.
