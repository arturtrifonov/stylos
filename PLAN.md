# Stylos — plan

What has been released, what is worked next and what waits in the queue. Status is not kept here: what is done is answered by the repository and by git.

Not normative. Rules live in [`ARCHITECTURE.md`](ARCHITECTURE.md) and the guideline directories under `docs/`; they win on any conflict. The vocabulary — milestone, release, wave — is [`ARCHITECTURE.md`](ARCHITECTURE.md) §8.

## Releases

| Release | Date | What it is |
| --- | --- | --- |
| `0.1.0` | 2026-09-05 | The contracts of the core set are fixed and the Figma library implements them. |
| `0.2.0` | 2026-10-17 | The first code release: Svelte 5 components, independent CSS, generated tokens and the workshop. |
| `0.3.0` | 2026-11-03 | Acceptance of the starting set is closed, with its limitations recorded in [the hand-off](packages/ui/verification/0.3.0.md). |
| `0.4.0` | 2026-12-15 | Divider, Mark and Uploader join the core; Modal, Drawer, Switcher Item and Alert Popup Timer gain what products asked for; Colors leaves for its own repository. |
| `0.5.0` | next | Components: wave 8, the first of alpha. |

Release notes are [`CHANGELOG.md`](CHANGELOG.md) and nowhere else. A release is cut by the owner.

## Next

The next wave is wave 8, the first of alpha. Its entries are not chosen yet; the owner names them, and the wave is added to the table below when they do.

A component is done when it is drawn in Figma or its contract says there is nothing to draw (STD-05), its contract is `ready`, it is implemented in `packages/ui` and shown in the workshop, and the checks of [`CLAUDE.md`](CLAUDE.md) pass.

## Waves

The starting set, in the order it was built. Together the waves are the checklist of the `0.1` milestone. The table is read by `tools/lib/plan.mjs` on every build, so its header and its `Entries` column are written for that reader: full registry ids, with `Radio Input / Label / Text` as the one shorthand.

| # | Wave | Entries | Ends with | Est. |
| --- | --- | --- | --- | ---: |
| 1 | Primitives and selection controls | Badge, Label, Loader, Indicator Status, Indicator Special, Button Inner, Link, Checkbox Input / Label / Text, Radio Input / Label / Text | a form column that renders from the library alone | 1 wk |
| 2 | The remaining small elements | Icon, Tag, Toggle Input / Label / Text | a filter row | 1 wk |
| 3 | The table | Table Cell Heading, Table Cell Text, Table Row Head, Table Row Body | a dense table carrying real data | 1–2 wk |
| 4 | Input | Input Text, Select, Dropdown Item Default / Parent / Checkbox / Toggle, Dropdown | a toolbar and filters above that table | 1 wk |
| 5 | The Button family | Button, Button Icon | every action on the screen | 2 wk |
| 6 | The shell | Modal, Drawer, Tooltip | a screen with its windows and panels | 1 wk |
| 7 | Urgent product dependencies | Accordion, Accordion Header, Alert Inline, Alert Popup, Alert Popup Timer, Input Search, Progress Bar, Switcher, Switcher Item, Switcher Item Icon, Tabs Horizontal, Tab Item, Tab Item Icon, Text Area, Divider, Mark, Uploader | the first product consumes provisional library components rather than inventing replacements | immediate |

## Queue

Everything after the starting set. A milestone is a decision about distribution, and its entries are the checklist that decision waits on. This table is read by `tools/lib/plan.mjs` too; every registry entry is named by exactly one of the two tables.

| Milestone | The decision it opens | Entries |
| --- | --- | --- |
| alpha | the decision that the library is ready for **internal distribution** — someone other than the author builds on it | Input Color, Input Date, Input Datetime, Input Email, Input Number, Input Password, Input Telephone, Input Time, Input URL, Multiselect, Select Cascade, Date Picker, Slider, Chips, Queryfield, Avatar, Image, Table Cell Actions, Table Cell Boolean, Table Cell Checkbox, Table Cell Expand, Table Cell Image, Table Cell Link, Table Cell Person, Table Cell Tags, Table Cell Heading Checkbox, Table Toolbar, Pagination, Button Group, Button Dropdown, Breadcrumbs, Tabs Vertical, Scrollbar |
| beta | the decision that it is ready **outside** — a product that is not ours, with the states a real screen has and an API that will not move under it | Toast, Popover, Skeleton Loader, Data Info, Metric, Card, List, Tree, Person, Event, Asset, Logo, Feature List, Hero, Code Snippet, Charts, Header, Side Panel Menu, Steps, Flex Layout, Tag Interactive, Table Cell Multiline |
| 1.0 | the decision that the library is **complete and its API is a commitment** | Code Editor, Code Editor Text Area, Code Editor Toolbar, Edit Mode, Audio Player, Video Player, Carousel |
| Parked | no decision waits on these — mobile, which this plan excludes (§8) | Bottom Sheet, Pull to Refresh |

## Not planned

- A consumer surface for someone without access to this repository: `registry.json`, a consumer skill, a consumer Stylelint config, a preview bundle for Claude Design, Code Connect files. Deferred until such a consumer exists.
- The proof stage this plan carried until 2026-12-15: a test screen built by an agent from published artifacts. Cancelled by the owner — Stylos is already built on in real products.
- A native icon set, mobile support, framework adapters beyond Svelte, writing to the Figma library that people draw, a licence and a public distribution channel.

Colors, the colour editor, is planned in [its own repository](https://github.com/arturtrifonov/colors).

The owner decided on 2026-12-24 to build one new service where a product sets up its own version of Stylos. The service takes the functionality of Colors ([`ARCHITECTURE.md`](ARCHITECTURE.md) §2.1). The system generates the components of a version, in code and in Figma, and they keep the look and the set that Stylos has today. The seven components that are made so far are in the package, and a product can already take its look from a project. The service itself comes next: the server that publishes projects, and its interface.
