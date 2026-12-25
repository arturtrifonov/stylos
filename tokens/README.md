# tokens/

The canonical token set — **the record**, and the contract everything downstream reads. Written by `tools/import-tokens.mjs` straight from a Figma export, using the authored declarations described below.

Figma is the source of the exported collections; this is the repository's record of them. Nothing sits in between: the exported files are read once at import and never committed, because a directory of exports collected one collection at a time is not an export of anything.

How it works and why it is shaped this way: SPEC 0001.

## Files

| | |
| --- | --- |
| `_naming.yaml` | **authored.** Which Figma collection and mode each canonical one comes from, and which roles may legitimately differ per mode. |
| `_styles.yaml` | **recorded from Figma styles.** Effect styles omitted by variable exports, with source IDs, ordered layers and theme colours. Maintained separately from collection imports. |
| `_special.yaml` | **authored.** The step scale the special colour roles are generated from, for every palette hue group (FND-COLOR-14). Never imported. |
| `_density.yaml` | **authored, not built yet.** What a product may choose about sizes and density, and what Stylos holds. The report, the checks and the generator of components read it, the Figma library and the `sizes.css` made by Stylos take their sizes from it, and no token value comes from it. |
| `_history.yaml` | **generated.** A line per import: when, which collection, how many tokens, what it did. |
| everything else | **generated.** Overwritten by `npm run tokens:import`. Never hand-edit — your change is gone at the next import, and the file says so at the top. |

The `_` prefix marks the files the pipeline treats specially, not the authored ones: `_naming.yaml`, `_special.yaml`, `_surface-motion.yaml` and `_density.yaml` are authored, `_styles.yaml` records styles, and `_history.yaml` is generated. Everything without the prefix is a canonical collection, and every one of those is generated.

`focus/base` is emitted from `_styles.yaml` as the composite token
`--stylos-focus-base`. Its halo preserves the original `Focus/Primary` values
and 16% alpha in both themes. The two other layers reference the canonical
`color/shadow/primary` and `color/shadow/base` roles. Style geometry is recorded
directly; no replacement dimensions or palette bindings are inferred. Update
this record from the Figma style when it changes. `tokens:check` validates both
themes and colour references; `tokens:css` includes style provenance in its manifest.

## Authored surface motion profile

`_surface-motion.yaml` records the owner's 2026-10-11 system decision under
FND-MOTION-19. It is separate from Figma exports and does not claim a Figma
variable id. It assigns an existing semantic gap token and an explicit initial
scale to every level from 0 through 6. The CSS build projects those records to
`--stylos-motion-surface-layer-N-shift` and `scale`, without level arithmetic.
Window-edge attachment selects FND-MOTION-18 independently; level 5 also has
a general profile for other attachments. `tokens:check` validates the complete
mapping and references; `tokens:report motion` renders current values.

## Authored special colour scale

`_special.yaml` records the owner's 2026-10-21 decision under FND-COLOR-14:
categorical colour has a fixed scale of its own, starting from the steps the
`warning` roles had in that day's export. Each entry is a role template with
`{hue}` where the hue group goes and the palette step it takes per mode —
`default`, or one per mode, as in the record. Loading the canonical set
generates every template for every palette hue group except `mono`, in palette
order, and places the result in `color` after that area's recorded roles: 11
templates × 22 hue groups = 242 roles. They behave like any other role
downstream, and `tokens.json` marks them as generated.

A `color` import never records a `*/special/*` variable. It drops Figma's copy,
warns where that copy's names or steps differ from the generated family, and
treats generated roles as surviving the import. `tokens:check` validates the
scale against the palette — every step it generates must exist for every hue
group — and fails if `color.yaml` records a special role. `tokens:report color`
shows the generated roles with the rest.

## Authored density

`_density.yaml` holds the owner's decisions of 2026-12-23 and 2026-12-24 on how
component sizes follow a density. Density is a setting of the base, not of a component.

All densities share **one ladder of seven steps**. A step is an object height with its
icon and its text. A size picks a step, and a density moves that choice by one: medium
in compact is the same step as small in regular. The record has two parts:

- **`settings`** is what a product may choose. The **anchor** is the height of a
  medium object in regular density. The **difference** is the difference in height
  between neighbouring steps, as a part of the medium object. Which **densities** a product
  has is its choice too. Every product has regular, and compact and spacious can be left
  out (owner's decision of 2026-12-25). The names are in `system.density`, so the choice
  needs no list here.
- **`system`** is what Stylos holds: the four levels of sizes. A product does not see
  these values, because a small change to one of them can break a size.

Each level points only to the one before it:

| Level | What it holds | Its modes | Example |
| --- | --- | --- | --- |
| 1. `scale` | the allowed numbers; people do not see it | none | 10, 12, 16 |
| 2. `density` | steps with a number for each density | the densities | `space/1000` is 10, 12 or 16 |
| 3. `size` | object, element, primitive, dot, gap, widget, layout | the sizes | `object/padding/1000` is `space/1000` in medium |
| 4. `component` | the properties of a component | none | `input/padding` is `object/padding/1000` |

**The number in a name is a ratio, not pixels.** The centre is 1000, the padding of a
medium input, so `space/1600` is about 1.6 of `space/1000`. The value of a step depends on
the density and on the anchor, and its name never changes. Other names were rejected:
pixels stop being true in another density, percent is hard to read, and words such as
"wide" read like sizes.

Heights, icons and texts come from the ladder, and spaces come from the steps of the
second level.

**A step grows with the anchor.** The record gives every step its value at anchor 40 in
regular density. At another anchor the step grows as much as the anchor does and takes the
nearest allowed value, so every space stays a whole number. Each step also stays larger
than the one before it, and only the lowest two may both be 1. The owner chose this on
2026-12-24, on a page with the real Button and Input Text, over moving all steps together
with fewer allowed values. The padding of a medium button in regular density:

| Anchor | 32 | 34 | 36 | 38 | 40 | 42 | 44 | 46 | 48 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `space/1600` | 16 | 18 | 18 | 20 | 20 | 22 | 22 | 24 | 24 |
| Moving all steps together | 16 | 16 | 16 | 20 | 20 | 20 | 20 | 20 | 24 |

The padding stays within 1 px of half the height there, and moving all steps together left
up to 3 px. The cost is three more allowed values, 14, 18 and 22, and less even distances
between neighbouring sizes.

**An object has several rows of padding and of text**, because a button is fuller than a
field and a list has only a little: `object/padding/300` to `object/padding/1600`, and
`object/text/800` to `object/text/1100`. A component takes a whole row and not a value for each size. In a row
of padding, medium takes the step in the name and the other sizes take its neighbours.

**A property of a component points to a row of `size` and never past it.** There are two
exceptions: a space that is the same in every size points to a step, as the padding of a
table does, and a radius points to `radius`. A component that the system makes keeps its
properties in its contract, in the block `look` (STD-08), as Button, Input Text and
Dropdown do. The record holds the properties only of components that have been tried and have no such
block yet, which is now the padding of a table. A component written in both places is an
error. All fields of the family Input share one set of properties.

**A list and its options have a row each.** The owner decided this on 2026-12-24. The space
around the options is `object/padding/300`, the sides of an option are `object/padding/700`,
and both grow with the size. So the text of an option stands under the text of the field that
opens the list, or up to 1 px beside it at today's setting. Among all settings, densities and
sizes, 17 of 135 are 2 or 3 px off, because each row is rounded on its own. The other way
was to calculate the sides of an option from the field. It is exact, but the option would
then need a field, and a list is also opened by other things.

| `object/…`, at today's setting | Extra small | Small | Medium | Large | Extra large |
| --- | --- | --- | --- | --- | --- |
| `padding/300`, around the options | 2 | 3 | 4 | 5 | 6 |
| `padding/700`, the sides of an option | 6 | 7 | 8 | 10 | 12 |

The gaps of a page follow the density too. They take the rows `gap` and `layout` in the
medium size of that density.

Three rules say how parts fit inside each other:

1. A nested component takes the size name of the component around it: a medium Badge goes
   into a medium Tab Item.
2. The space around a nested part is calculated, `(outer - inner) / 2`. It has no row,
   because a row is rounded on its own and the part would sit off the middle.
3. An icon has no size of its own. The main icon is as high as an element in an object,
   and as a primitive in an element, such as Tag. A small service icon, such as clear or
   validation, is as high as a primitive in an object too.

**Every row of `size` has a line in `system.about`** that says what the row is for. A
designer reads it in Figma beside the variable.

**The package takes no value from this file yet.** Neither do `tokens:css` and the
library that people draw in Figma. What `components:generate` makes does: the library for
Figma, and `sizes.css` with the rows, such as `--stylos-object-height`, in every density
that the product has ([`tools/README.md`](../tools/README.md)). The same command takes the
anchor, the difference and the densities that a product chose, and a hue for each tone.

To see every setting, and where each value breaks, run:

```bash
npm run -s version:report > density.md
```

`tokens:check` validates the record: the anchor role exists, the anchors are even
and include the value that role has today, regular moves by 0 steps, the densities rise
from compact to spacious, every step has an allowed value at every anchor, every row is
named by its ratio and has its line in `system.about`, and every property of a component points to a row, a step or a radius
that exists. `npm test` checks that every combination of the settings keeps every contract and
stays readable, so a new or changed contract that does not fit fails there. It also checks
that the rows keep their order in every size, that a nested part sits in the middle on
whole pixels, that neighbouring sizes of Button and Input Text never get the same padding,
and that both keep today's heights, paddings and gaps at anchor 40 and 20 %.

## The nine canonical collections

Figma's ten collections fold into nine. The folding is declared in `_naming.yaml`, never inferred.

| File | Layer | Modes | From |
| --- | --- | --- | --- |
| `palette.yaml` | primitive | `light`, `dark` | `palette.light` + `palette.dark` — two Figma collections, one canonical palette |
| `color.yaml` | semantic | `light`, `dark` | `color` |
| `motion.yaml` | primitive | `default` | `motion` — the supplied export names its mode `Mode 1` |
| `dimension-scale.yaml` | primitive | `default` | `dimension.scale` |
| `dimension.yaml` | semantic | `default` | `dimension` |
| `font.yaml` | primitive | `default` | `font` |
| `radius.yaml` | primitive | `default` | `radius` |
| `effect.yaml` | primitive | `default` | `effect` |
| `border.yaml` | primitive | `default` | `border` |

The two palettes are separate in Figma so a semantic role can bind to a *different step* per mode, not merely to a different value of the same step — `text/static-light` is `slate/25` in light and `slate/975` in dark.

## References come from Figma, not from a map

Every reference in `tokens/*.yaml` is read from `com.figma.aliasData` in the export — Figma records what each variable is bound to. There is no authored alias map, and nothing is inferred by matching values.

A token that Figma binds to another stores **only the reference**; the value is obtained by following it. Storing the resolved value beside it would be a cache of a derived fact, and a cache is a thing that goes stale.

A binding that carries its own opacity — Figma's composed colour, which the shadow colours use — is stored as the reference **and** an `alpha`, never as the colour that results. The alpha recorded is the opacity applied at that binding, not the composed value: `resolve()` multiplies an alpha in on every hop it passes, so a step that is itself translucent contributes its own where it is resolved. An opacity that is itself bound to a variable fails the import rather than being flattened.

A colour Figma did not bind at all is a literal, and is taken exactly as exported. No colour role is one today.

## Commands

[Colors](https://colors.arturtrifonov.com), a separate application, edits the
base colours from the snapshot of this record that the site publishes at
`colors/stylos.json`: palette values, semantic role bindings and the steps of
the special scale. A draft exported from it is checked here with
`npm run colors:review -- <file>`. Adding `--out <preview-directory>` builds
a review package containing proposed CSS, a token manifest and role impact data,
including new special families and opacity, and the proposed `_special.yaml` when
the scale changed. Neither Colors nor the review writes canonical files or changes
import ownership: repository updates still come from Figma exports through
`tokens:import`.

Motion durations retain their exported `{value, unit}` as a nested YAML mapping,
including `ms` or `s`. Easing values retain the supplied `linear` or
`cubic-bezier(...)` string. Import and canonical checks validate both types;
the CSS build emits duration units and unquoted easing expressions under
`--stylos-motion-*`. The export contains no visual-delay tokens, so none are
invented. Behavioural waits remain separate from these transition parameters.

```bash
npm run tokens:import -- --collection radius ~/Downloads/"Mode 1.tokens.json"
npm run tokens:check              # verify the set against itself
npm run tokens:check -- --strict  # also fail on warnings
npm run tokens:report             # render current values as Markdown
```

Import replaces the collections you name and leaves the rest alone. A collection with several modes — `palette`, `color` — must be imported whole, since importing one mode alone would leave the other at a different moment in time.
