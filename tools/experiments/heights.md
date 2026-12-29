# Heights and proportions

[Geometry playground](README.md) · `#heights`

An object sets the reference height. A component chooses a level in its contract.
The project chooses Regular M from 32 through 48 px in steps of two and a
Small or Large [size step](size-steps.md). The release owns the proportions.

1. Select the seven final Object sizes for that base and step.
2. Take five consecutive positions starting at the first for Compact, second
   for Regular or third for Spacious. Use these pixels directly, including
   the sizes above 64 px.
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
