# Icon proportions

[Geometry playground](README.md) · `#icons` · [Decision](../../ARCHITECTURE.md#icon-proportions)

Change the project icon scale. The top row uses the default 100% scale. The bottom row uses the project. Both rows use the same
size, density and spacing. The table shows all retained sizes.

1. Resolve the Object base size for the chosen size and density.
2. Apply the system share for the slot (55% for Object, 45% for Element)
   and the common project scale. Round once to the nearest allowed positive
   even size. A tie goes to the larger size.
3. Button and Tag both have primary icons, at Object and Element level
   respectively. Select uses the Object level for its arrow and chooses
   the Element level for its clear action.

[Button Inner](../../docs/components/registry/button-inner.yaml) is sized by
its parent. In Select the parent passes the clear footprint to Button Inner.
The cross fills the assigned square. There is no second multiplication.
A different parent can pass any footprint its own layout requires.

| Regular M, base 40 px | Button and Select arrow | Tag | Clear slot | Primitive |
| --- | ---: | ---: | ---: | ---: |
| 90% | 20 | 16 | 16 | 18 |
| 100% | 22 | 18 | 18 | 18 |
| 110% | 24 | 20 | 20 | 18 |

At Compact XS with the same base and a Large size step, 90% gives 10 and
8 px. Check legibility in the intended context.

The 22 px Object icon at 100% makes a [one-line menu row](nesting.md)
34 px tall at Regular M with 6 px padding above and below. At the edge of a button the optical correction reduces
the 22 px footprint to 20 px while keeping the drawing at 22 px. Interactive
hit areas are separate.
