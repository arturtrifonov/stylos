# Icon proportions

[Geometry playground](README.md) · `#icons`

Compare the current release with three candidate ratios. The release binds a main
object icon to the element size and an element icon to the primitive size. The
experiment also tries an icon inside a primitive. Its example uses a check mark.
A numeric counter still follows the primitive level.

For each candidate, multiply the resolved base size of the immediate container
by one ratio. Pick the nearest allowed positive even size, preferring the larger
value on a tie. Use the base size before laying out content to avoid a cycle.
The object icon uses the object base size even inside a content-sized menu row.

| Medium Regular, base 40 px | Container | Current | 50% | 55% | 60% |
| --- | ---: | ---: | ---: | ---: | ---: |
| Object | 40 | 26 | 20 | 22 | 24 |
| Element | 26 | 18 | 14 | 14 | 16 |
| Primitive | 18 | — | 10 | 10 | 10 |

At the edge of a button the existing optical correction subtracts the greater
of 2 px and one tenth of the icon rounded to whole pixels from its footprint.
The 22 px box occupies 20 px there. The drawing keeps its full box.

The [one-line menu row](nesting.md) currently takes its content height from
the icon. At Medium Regular with 6 px above and below, changing the icon from
26 to 22 px reduces the row from 38 to 34 px. Compare this with centring a
22 px drawing in the existing 26 px slot before changing the default.

Compare the smallest and largest contexts before choosing a default. In Compact
XS at base 40 and step 20%, 55% gives 12, 6 and 6 px. The smallest icons need
visual review. The examples use the registered Stylos marks. No minimum or
new default has been adopted. Secondary marks and interactive hit areas still
need their own checks before changing a production contract.
