# Object size steps

[Studio 5.3 decision](../../ARCHITECTURE.md#base-sizes-and-spacing) · 2026-12-29

The [release record](../../tokens/_density.yaml) supplies these rows to the
[playground](heights.md), Studio and both generators. The project saves
`scale.anchor` and `scale.sizeStep`. The defaults are 40 and `large`.

Choose the Regular M base and the distance between sizes. A larger step
spreads sizes around the same base. At 48 px, for example, the two Regular
XL sizes are 64 and 68 px. Rounding them again on the current grid would
give 64 px twice.

## Object sizes in pixels

Read five consecutive values from one row. Compact starts at −3, Regular
at −2 and Spacious at −1. The first and last columns of measurements supply
only Compact XS and Spacious XL. The middle five show Regular.

| Base | Step | −3 | −2 · XS | −1 · S | 0 · M | +1 · L | +2 · XL | +3 |
| ---: | :--- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 32 | Small | 20 | 24 | 28 | 32 | 36 | 40 | 44 |
| 32 | Large | 20 | 22 | 26 | 32 | 38 | 44 | 50 |
| 34 | Small | 20 | 24 | 28 | 34 | 40 | 44 | 48 |
| 34 | Large | 20 | 22 | 26 | 34 | 42 | 48 | 54 |
| 36 | Small | 20 | 24 | 30 | 36 | 42 | 48 | 52 |
| 36 | Large | 20 | 22 | 28 | 36 | 44 | 52 | 58 |
| 38 | Small | 20 | 26 | 32 | 38 | 44 | 50 | 56 |
| 38 | Large | 20 | 22 | 30 | 38 | 46 | 54 | 62 |
| 40 | Small | 20 | 28 | 34 | 40 | 46 | 52 | 60 |
| 40 | Large | 20 | 24 | 32 | 40 | 48 | 56 | 64 |
| 42 | Small | 22 | 28 | 36 | 42 | 48 | 56 | 64 |
| 42 | Large | 20 | 24 | 34 | 42 | 50 | 60 | 68 |
| 44 | Small | 22 | 30 | 38 | 44 | 50 | 58 | 66 |
| 44 | Large | 20 | 26 | 36 | 44 | 52 | 62 | 72 |
| 46 | Small | 24 | 32 | 38 | 46 | 54 | 60 | 68 |
| 46 | Large | 20 | 28 | 36 | 46 | 56 | 64 | 74 |
| 48 | Small | 24 | 32 | 40 | 48 | 56 | 64 | 72 |
| 48 | Large | 20 | 28 | 38 | 48 | 58 | 68 | 78 |

## Checks

- Each row rises in even pixels from at least 20 px. Neighbours are at
  least 4 px apart except for 20 to 22 at the bottom.
- At a fixed step and position, increasing the base by 2 px keeps the
  value or adds 2 or 4 px. A larger base never shrinks a size.
- In Regular, choosing Large moves S down and L up by 2 px. XL grows
  by 4 px. XS shrinks by 4 px where possible, or by 2 px at bases 32–36
  to leave room for Compact XS.
- At bases 32–40 both steps reach 20 px at Compact XS. Keep this floor.
  At the upper end the last value can exceed 64 px without changing the
  allowed spacing or icon values.
- A position has the same Object size across densities. For example,
  at base 40 with Large, Compact M, Regular S and Spacious XS all use 32 px.
  Hiding S leaves the other two measurements intact.
