# One spacing scale

[Geometry playground](README.md) · `#spacing`

A project chooses one spacing shift. The engine supports seven positions from −3 to +3.
Padding, gaps, layout insets and distances on either axis use the same scale.
The release owns the ordered steps. The component contract chooses how to read
them. No object, element or primitive is restricted to a set of padding tiers.

## Fit the ladder once

The [engine](../../packages/engine/src/spacing.mts) takes a reference size, the
ordered reference distances and the allowed distances. Multiply the reference
distances by `anchor / reference`. Fit the entire sequence to the permitted
values, keeping it increasing. The smallest value may repeat at the lower end.
At the current reference size of 40 px the positions are as follows.

| Step | 50 | 100 | 200 | 300 | 400 | 500 | 600 | 700 | 800 | 1000 | 1200 | 1600 | 2000 | 2400 | 2800 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Pixels | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 10 | 12 | 16 | 20 | 24 | 28 | 32 |

The IDs name positions. Adding the IDs does not guarantee additive distances
after fitting or shifting. Use the [shared content guide](nesting.md) for edges
that must align. Changing the object step percentage alone preserves this ladder.

## Select a position, then shift

1. A size row chooses a central step and uses its neighbours for the other
   sizes. Button starts at 1600. Input and Select start at 1000.
2. An explicit row names one step per canonical size. A two-line caption uses
   100, 200, 200, 300, 300. Repeated entries keep adjacent sizes together.
3. A direct reference ignores the size axis. Table cells take step 800 at every
   size so a mixed-size column keeps a single edge.

For every binding, add the density offset and project spacing shift to the
selected position. Read the resulting distance. At the lower boundary use the
minimum. Above the named ladder use the remaining allowed distances in order.
The original ladder ends at 44 px. The engine appends 48, 52 and 56 px after
fitting the ladder. A dotted underline marks these distances. This preserves
the existing steps and covers every named position at Spacious +3, even
at base 48. A missing step still fails validation.

At −4, a Compact XS menu at base 32 would leave only 1 px beside an icon
whose optical correction requires 2 px. At +4, some rows would have larger
block than inline padding. The current range avoids both cases. Several
small steps can still meet at the 1 px floor.

| Medium Regular, base 40 px | −3 | −2 | −1 | Default | +1 | +2 | +3 |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Button sides | 10 | 12 | 16 | 20 | 24 | 28 | 32 |
| Field sides | 7 | 8 | 10 | 12 | 16 | 20 | 24 |
| Table column | 6 | 7 | 8 | 10 | 12 | 16 | 20 |
| Icon to text | 3 | 4 | 5 | 6 | 7 | 8 | 10 |
| Between actions | 6 | 7 | 8 | 10 | 12 | 16 | 20 |
| Between options | 1 | 2 | 3 | 4 | 5 | 6 | 7 |

A fixed-height control centres its content. A content-sized row can grow with
its padding. Distributed space and optical corrections derive from geometry.
The scale leaves the choice of visual grouping to the contract author.
