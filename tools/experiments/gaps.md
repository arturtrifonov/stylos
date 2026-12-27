# External intervals

[Geometry playground](README.md) · `#gaps`

The containing layout owns the distance between adjacent controls. A second
project shift moves both axes through a fixed pair of rows.

| Adjacent items | Axis | Starting step | −1 | Default | +1 |
| --- | --- | ---: | ---: | ---: | ---: |
| Actions in a row | Inline | 800 | 8 | 10 | 12 |
| Options in a list | Block | 300 | 3 | 4 | 5 |

Values assume Medium Regular at 40 px. Add size offset, density offset and the
external shift to each starting position on the [shared scale](padding.md).
The two rows are five positions apart until the lower bound is reached. The
vertical interval cannot become larger than the horizontal interval in this
pair. Other layout families can declare different pairs in the release.

Do not infer grouping from a comparison of padding and gap alone. A filled button
with 20 px side padding can sit 10 px from its neighbour. A gap between an icon
and its caption moves with internal spacing. A gap between controls moves with
external spacing. Distributed free space is outside both matrices.

Try the two opposite shifts at the smallest size. At a 40 px anchor, XS Compact
with more padding and less external space produces 4 px above and below each
option with 1 px between options. The experiment exposes all nine combinations.
Their optical suitability still needs human review. No universal minimum ratio
between the two families is assumed.
