# One spacing scale

[Geometry playground](README.md) · `#spacing`

A project chooses one spacing shift. The experiment offers −1, 0 and +1.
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
A binding that exhausts those distances needs a release decision. The playground
marks unaddressable positions with a dash and rejects unresolved bindings.

| Medium Regular, base 40 px | −1 | Default | +1 |
| --- | ---: | ---: | ---: |
| Button sides | 16 | 20 | 24 |
| Field sides | 10 | 12 | 16 |
| Table column | 8 | 10 | 12 |
| Icon to text | 5 | 6 | 7 |
| Between actions | 8 | 10 | 12 |
| Between options | 3 | 4 | 5 |

A fixed-height control centres its content. A content-sized row can grow with
its padding. Distributed space and optical corrections derive from geometry.
The scale leaves the choice of visual grouping to the contract author.
