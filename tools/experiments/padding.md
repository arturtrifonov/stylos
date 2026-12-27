# Internal spacing

[Geometry playground](README.md) · `#padding`

The project selects one shift of −1, 0 or +1. A component binds to one role.
Button uses wide, Input and Select use regular. A future component can choose
tight without adding another project control.

The spacing ladder comes from `spacesOf` in [version.mjs](../lib/version.mjs).
Scale the reference spacings by `anchor / 40` and fit the whole ordered sequence
to the allowed values. The smallest value may repeat at the lower boundary.
The step IDs are stable names. At 40 px the positions are as follows.

| Step | 50 | 100 | 200 | 300 | 400 | 500 | 600 | 700 | 800 | 1000 | 1200 | 1600 | 2000 | 2400 | 2800 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Pixels | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 10 | 12 | 16 | 20 | 24 | 28 | 32 |

Index each row by `origin position + size offset + density offset + padding shift`.
Stop at the minimum. The release supplies one further allowed value above the last
named step for XL Spacious with a positive shift. A missing upper value fails
validation. Changing the height step percentage alone preserves the spacing scale.

| Role | Origin | −1 | Default | +1 |
| --- | ---: | ---: | ---: | ---: |
| Tight object | 800 | 8 | 10 | 12 |
| Regular object | 1000 | 10 | 12 | 16 |
| Wide object | 1600 | 16 | 20 | 24 |
| Element | 800 | 8 | 10 | 12 |
| Primitive | 400 | 4 | 5 | 6 |
| Table column | 800 | 8 | 10 | 12 |
| Icon to text | 500 | 5 | 6 | 7 |

Values here assume Medium Regular at 40 px. Table columns omit the size offset to
keep rows aligned. Equal defaults can have different dependencies. Element and
primitive origins are proposals based on the medium Tag and Badge examples.
The actual component registry still owns their existing individual runs.

A fixed-height control centres its content. Its vertical clearance follows from
the height and the content. Increasing the padding family alone must not stretch
that control. A content-sized row uses the explicit block padding described under
[nesting](nesting.md). Optical overhang remains a derived correction.

Try changing the internal shift while looking at the table, field and button.
The distances between their positions on the scale stay fixed. Their pixel ratios
need not be identical at every anchor.
