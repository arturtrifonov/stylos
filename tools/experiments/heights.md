# Heights and proportions

[Geometry playground](README.md) · `#heights`

The [Studio size step proposal](size-steps.md) replaces the percentage
calculation in step 2 below. This page describes the running playground.

An object sets the reference height. A component chooses a level in its contract.
The project chooses the reference height of Medium in Regular from 32 through
48 px in steps of two, plus the 16% or 20% step. The release owns the proportions.

1. Give XS, S, M, L and XL offsets −2 through +2. Add the density offset
   (Compact −1, Regular 0, Spacious +1). This selects one of seven positions.
2. Calculate every target as `anchor × (1 + position × difference)`.
   Use the nearest allowed positive even value with a minimum object height
   of 20 px. Prefer the larger value on a tie. Resolve from the bottom up,
   advancing to the next value when two object steps would collide.
3. Derive each smaller level from the resolved object. Resolve the [two icon roles](icons.md)
   from the same object size. Round each share to the nearest allowed even value. Text takes the nearest supported font size
   with the release minimum. One row of text does not force the next row up.

| Role | Share of object | Medium at 40 px |
| --- | ---: | ---: |
| Object, such as a button or field | 100% | 40 |
| Element, such as a tag | 64% | 26 |
| Primitive, such as a badge | 45% | 18 |
| Dot | 25% | 10 |
| Object icon at 100% | 55% | 22 |
| Element icon at 100% | 45% | 18 |
| Button text | 50% | 20 |
| Field text | 45% | 18 |
| Supporting text | 35% | 14 |

The [release record](../../tokens/_density.yaml) supplies the level and text coefficients.
The playground applies one scale to the two icon proportions. Rounding can break nesting even
when the unrounded ratios appear ordered. At 62 px, 56% for an icon gives 34 px
and 55% for text gives 36 px. A future alternative profile must pass the full
matrix after rounding. Tag and Badge illustrate level assignments. Their
hand-authored sizes and type mappings remain unchanged.

Try switching between Small Regular and Medium Compact. The shared position
gives the same heights. Removing other public sizes preserves those measurements.
