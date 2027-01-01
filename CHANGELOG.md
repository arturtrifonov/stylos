# Changelog

All notable changes to the Stylos Design System project (foundations, components, skills, documentation, and — later — the code package) are recorded here. Format is loosely [Keep a Changelog](https://keepachangelog.com/); the versioning rules — what one version line covers, what major, minor and patch mean here, and what is not promised before `1.0` — are [`ARCHITECTURE.md`](ARCHITECTURE.md) §9. **This file is the only source of release notes**: the GitHub release body and the Figma publish description are copies of a section below, made when the release is cut.

## [Unreleased]

- **Fix Figma library updates.** Flag pending Foundations bindings across
  pages. Keep the component colour when swapping monochrome icons and
  show spacing changes in both directions, including a return to zero.

- **Fix Figma library installation.** Keep private marks inside their frames,
  restore displaced marks in existing templates and preserve Dropdown labels
  on the first run. Refresh renamed Foundations in the library picker.

- **Connect copied Figma libraries to Studio.** Preview a published revision
  in Foundations, then link Components to the published copy. Apply later
  revisions to the same files.

- **Build Studio from a published Stylos revision.** The editor keeps its
  installed appearance while you edit, publish or roll back a project.
  See the installed revision on the Projects page.

- **Connect frontend projects with the Stylos CLI.** Check Published with
  `stylos status`, pull a verified revision or return to an earlier one.
  Build offline with Vite using the revision committed to git.

- **Connect products to published Studio revisions.** Create and revoke
  read tokens per project. Download a verified manifest, lock, CSS and
  Figma data for the same revision even when Published changes.

- **Keep older Studio builds visible in History.** Download their original
  published files without interrupting the current preview or comparison.

- **Save, compare and publish revisions in Studio.** Review changes on the same
  example, restore earlier settings or republish a saved library while keeping
  draft edits. Download the verified lock, CSS, Figma data and manifest.

- **Edit colors in Studio.** Adjust palette curves, tone assignments and shared
  templates alongside geometry. Preview Colors imports, inspect live contrast
  and set separate AA and AAA policies for each project.

- **Edit geometry and family styles in Studio.** Choose sizes, densities,
  spacing, icon proportions and corners. Set Round and Shadow by family
  and compare the results with the published library on the same examples.

- **Try the Studio draft on a live team form, toolbar and component matrix.**
  Compare it with the published project while keeping your example inputs.

- **Open Studio at `/app/` on the Stylos site.** Keep documentation and
  Storybook public, sign in with Pocket ID and check saved projects before updates.

- **Start Studio locally with `npm run studio`.** Copy the published Stylos
  project, edit base size and corners, undo across tools and reopen saved drafts.
  Studio detects conflicting edits and keeps a local recovery copy.
- **Refresh the Stylos logo.** Studio and the documentation site share the
  new mark and wordmark.

- **Fine-tune spacing and choose project sizes.** Each step from −3 to +3
  adjusts padding and gaps by 5% of their original distance. Select any
  sizes including Medium. CSS and Figma keep the measurements of retained
  sizes. Existing publications stay pinned to their original build.

- **Keep Figma instances linked through renames.** The plugin previews links
  for older files, stops on identity conflicts and lists retired objects.
  Rebuild the plugin and regenerate `figma-library.json` in format 2.

- **Generate Button Icon alongside Button.** Both follow the same icon
  scale, colours, shadows and focus rules in CSS and Figma. At Regular
  Medium both buttons use 22 px icons by default.

- **Style Input fields together.** Input Text and Select share their field
  layout, validation and colours across CSS and Figma. Turn off normal
  shadows for the Input family while keeping focus visible.

- **Style component families together.** Input, Button and Tag share corner
  choices within each family. Button can also turn off its shadows. Reuse
  Object and Element Round across sizes and densities in CSS and Figma.
  Revision 3 reports conflicting older corner choices during draft migration.

- **Adjust project corners in CSS and Figma.** Choose one of thirteen radius
  scales or set all five steps. Eligible families can inherit Round or keep
  their own choice. Keyboard focus follows the resulting shape.

- **Check project results across environments.** The same editing scenarios now run
  in Chrome, Node.js and the installed offline package. A separate benchmark measures
  editing and inspection with the standard project and two larger synthetic systems.

- **Trace project values and compare drafts.** Inspect the source of a colour, shadow or
  size, find known consumers and see when a binding changes without changing the displayed
  value. Diagnostics link to the affected use and report partial component coverage.

- **CSS, Figma and previews share one resolved project.** Inspect values without building
  either library, or generate the stylesheet in memory. Both libraries use the same
  colour bindings, geometry and ordered shadow layers.

- **Projects can adjust spacing and icon scale.** Seven spacing positions move padding
  and gaps together. One icon scale applies to both Object and Element icons at 90%,
  100% or 110%. The default is 100% with neutral spacing.
  CSS, Figma and contrast checks now use the same geometry.

- **Projects can set separate AA and AAA contrast rules.** Silence notifications, warn or
  block publication at each level. Compare a draft with a saved revision, trace affected
  colours and component states, and see which checks still need a background.

- **Base and the five accent tones can now differ between light and dark.** A role can
  follow its default, keep a custom step or stay on a fixed colour. CSS and Figma share
  the resolved special colours, shadows and focus halo. Project revisions now use version 2.
  The local migration command reports which version 1 bindings it assumes were inherited.

- **The shared engine can edit a whole palette in one operation.** Adjust selected colours
  in light or dark mode, apply a curve, duplicate a row or insert a step. Reopening the
  project restores the resulting colours and original coordinates in revision format 1.

- **The shared engine now checks colour previews before rendering.** OKLCH and CIELCH
  edits keep their original coordinates when a colour falls outside sRGB. The browser
  and offline package use the same conversions, layer compositing and luminance calculations.

- **Project settings now use a shared TypeScript engine.** One release definition can
  validate multiple drafts in memory. The offline product build carries the same checks
  for scale, density, palette and semantic bindings. The revision format stays at version 1.

- **Local projects can save, restore and publish independent revisions.** A copy starts
  from published Stylos settings. The installed package and the Figma generator now
  share a complete revision with palette edits and per-mode bindings. Regenerate
  older unversioned Figma libraries for the updated plugin.

- **The density settings are decided and recorded in `tokens/_density.yaml`.** All
  densities share one ladder of seven steps: compact takes every size one step lower
  than regular, and spacious one step higher. The gaps of a page follow the density
  too. Choose Regular M from 32 to 48 px and a Small or Large size step.
  Studio, CSS and Figma use the same seven values. Project settings now
  use `scale.sizeStep` with `small` or `large`. Percentage steps are removed.
- **The record gives sizes four levels: the allowed numbers, the steps of a density, the
  rows of a size, and the properties of a component.** Each level points only to the one
  before it. The number in a name is the ratio to 1000, the padding of a medium input, so
  `space/800` or `object/padding/1600` stays true in every density. A step grows with the
  height that the product chose, and takes the nearest allowed value. The record also says
  how a part fits inside an object: the nested component has the same size name, and the
  space around it is calculated.
- **A contract can hold the look of its component, and Button is the first.** The new block
  `look` names the sizes, the parts and the colours, and `npm run components:generate` makes
  the Svelte file and the styles from it. STD-08 and STD-09 replace STD-07.
- **The same contract makes Button in Figma.** `npm run components:generate` also writes the
  data of a Figma library: every colour, the sizes in three densities, the shadows and the
  three Button sets. The code in `tools/figma/` draws it inside Figma and changes nothing
  when it runs again. Only the generator writes such a library, and nobody edits it by hand.
  The Stylos files that people draw are not written to.
- **Label and Input Text are made from their contracts too, in code and in Figma.** The block
  `look` can now describe a label and a text field: the parts at the sides of the text, the
  label above it, the marks of a check, and the colours of each state. Their
  text takes the new rows of sizes, so a medium field has a text of 18 instead of 16.
- **Dropdown and Dropdown Item Default are made from their contracts too.** The block `look`
  can now describe an option and a list. The colours, the states and the markup are the ones
  of the package. The sizes follow the rows, so a medium option is 38 high instead of 36, and
  the space around the options grows with the size: 2, 3, 4, 5 and 6 instead of 4 everywhere.
  It takes the new row `object/padding/300`. The focus ring of an option stands inside it,
  because a list with less space around its options would cut a ring outside. In Figma the
  options, the search, the way back and the buttons stand in slots of Dropdown.
- **Select and Button Inner are made from their contracts too.** The block `look` can now
  describe a select, with its clear button and its arrow, and a button that stands inside
  another component. The markup, the colours and the states are the ones of the package, and
  the sizes are the ones of the made Input Text. The mark of a check stands at the same
  distance from the text as in Input Text, and the placeholder stands where the value
  stands. In Figma the button has no size of its own, so an instance may have any size and
  its halo and focus ring follow.
- **The made components can have another height and other colours.**
  `npm run components:generate -- --anchor 34 --size-step small --primary teal --danger rose`
  writes the tokens, the sizes and the data for Figma of that setting. The files of the
  components stay the same, and in Figma only the values of variables change. A product
  chooses a hue of the palette for the main colour, information, success, warning and
  danger. A hue that a person added to the palette in Colors can be chosen too. In CSS
  `data-density` switches the density.
- **A product chooses its densities, and one entry answers for the whole setting.**
  `npm run components:generate -- --densities regular,compact` leaves the third density out of
  the styles and out of the Figma library. Every product has regular. The new
  `tools/lib/generator.mjs` says what may be chosen, what is wrong with a setting and what
  follows from it, for the build of a product and for the service that comes next. It also
  remarks on a tone whose new hue gives the text of a filled button a contrast below 4.5. In
  Figma a density that a product gave up stays in the file and is listed.
- **A Figma plugin makes the library and updates it.** A person chooses the file
  `figma-library.json`, sees what would change, and applies it. The plugin saves a version of
  the file first, keeps the links from other files, and asks before it takes over a library
  that it did not make. The file remembers its release and setting. The plugin reads a file
  and not an address, because the service that keeps the setting of a product does not exist
  yet. For now only the owner's Figma account has the plugin; `npm run plugin:build` makes it,
  with a page that shows the panel in a browser.
- **The package has the seven components that are made from their contracts**: Button, Button
  Inner, Label, Input Text, Select, Dropdown and Dropdown Item Default. Their props, colours
  and states are the same, and the sizes follow the rows. From extra small to extra large the
  text of Button is 12, 16, 20, 24 and 28 instead of 12, 14, 18, 22 and 26. The text of the
  others is 10, 14, 18, 22 and 26: a medium field had 16, and a medium Label had 16 too. Input
  Search and Text Area hold the new Label over a field with the old text. `@stylos/ui/tokens.css` has the sizes of the three densities,
  and `data-density` switches them for these seven. `behaviors/button.css` is gone, and Button
  Icon has its own styles without a change in how it looks.
- **A product takes its look from a project.** `npx stylos init <address>` connects the product,
  `npx stylos pull` brings a new revision and says what changed, and the plugin
  `@stylos/ui/vite` makes `tokens.css` from the revision when the product is built. The revision
  is a file in the product, so the build needs no server. The service that publishes projects
  does not exist yet. The trial product in `apps/example` shows the whole way with a stand-in.
- **`npm run version:report` shows what each setting gives and where values break.**
  `npm test` checks every combination of the settings against the size rows of all
  contracts, so a component that does not fit one of them fails there.

## [0.4.0] — 2026-12-15

Three components join the core, which is now 51 entries, every one **ready**.
Windows, notices and segments gain what products asked for, and the Colors
editor leaves for its own repository. The package remains private and
UNLICENSED, consumed as a git dependency.

### Compatibility

- **Modal dims the page and closes on a click outside it.** Both are on by
  default, so remove a scrim of your own. The custom property
  `--stylos-window-backdrop` is no longer read; the colour is the
  `shadow/backdrop` role. `closeOnBackdropClick={false}`, or the same option of
  `windowBehavior` in independent HTML, turns off the closing but not the dimming.
- **Icon-only controls show their own tooltip.** Remove any Tooltip wrapped
  around a Button Icon, Switcher Item Icon or Tab Item Icon, or two tooltips
  show.
- **Text Area changes size.** Its text and height follow Input Text's scale at
  every size; the values are under *Changed*.
- **Figma: the Uploader set is redrawn.** Its component keys are kept, but its
  properties are new, so overrides in existing instances have to be set again.
  Two disabled variants of Scrollbar / Horizontal had the wrong name and are
  renamed.
- `@stylos/ui` no longer declares `./registry.json`, `./registry/*.json`,
  `./stylelint` and `./skill`. The files behind these exports never existed.
- The rest is additive. No component and no component property is removed.

### Acceptance and known limitations

- **Evidence:** 33,347 packaged SSR cases and 66,694 renders in headless Chrome
  156, light and dark, with no errors and no axe violations. The 14 checks axe
  leaves incomplete are the ones determined by hand for `0.3.0`
  ([record](packages/ui/verification/regression-2026-11-03.md)). No full-product
  accessibility claim follows from this release.
- The light-theme contrast of Button and Tag status colours, and Switcher's
  overflow at 320 px, stand as `0.3.0` recorded them.
- Use `onchange` on Uploader itself, not a `change` handler on an ancestor. A
  Svelte handler there gets nothing, and a native listener gets the unchecked
  files from the picker and nothing for a drop. Choosing again only the file that was already accepted leaves the rejection
  message in place.
- The additions were checked in Chrome. Safari and screen readers were not
  checked for them, and Firefox only in part.

### Figma library

- **Divider** is a new set, horizontal and vertical.
- **Uploader** is redrawn on current tokens, with the contract's names. The
  browse text is a Link instance, so its text and properties are set on their own.
- **Text Area** takes Input Text's sizes in every variant.
- **A scrollbar's thumb can show the share in view.** The thumb no longer stops
  at 80 units. Hide the Spacer in a Scrollbar instance and set the bar's start
  and end padding to place the thumb and set its length. Scrollbar / Horizontal
  now mirrors the vertical set: besides the two names, three over-thick absolute
  variants are corrected. (#100)

### Added

- **Uploader.** A zone that takes files dropped on it or chosen in the picker,
  as a link inside its line or a button under it. It checks every file against
  `accept`, `maxSize` and `maxCount`, gives the product only the files that
  pass, and says why the others were not added. A form reset clears it, and a
  disabled `fieldset` disables it. `acceptsFile` and `checkFiles` are exported. (#104)
- **Mark.** A product's own shape, such as a service's logo, in any icon slot:
  the icon footprint, in the drawing's own colours or, with `currentColor`, in
  the text colour. Hidden from assistive technology. Logos stay out of the icon
  set (FND-ICONS-15).
- **Divider.** A line that stands between two things and belongs to neither:
  a line in `border/secondary`, horizontal by default or vertical in a row, with
  no margin of its own. It is a decorative `<span>`; `element="hr"` makes it a
  native separator with the same look. (#99)
- **Modal dims the page.** A new colour role, `shadow/backdrop`, dims the page
  behind a Modal and fades with it. A press that starts and ends on it closes the
  Modal. Drawer keeps no dimming. (#102)
- **Modal and Drawer buttons are configurable.** Each footer button takes a
  tone, a state and leading and trailing icons, as its Figma instance does:
  `primaryButtonTone="warning"` for an answer that loses something (#105),
  `primaryButtonState="disabled"` until a form is valid. Treatment, order and
  size stay the window's. `width` is documented as what it is: any CSS width,
  whatever the `size`.
- **Alert Popup Timer can wait without an end.** `progress="unknown"` gives
  the notice Progress Bar's moving stripes instead of a countdown, and draws no
  counter; `duration` and `remainingTime` are not read then. The default,
  `remaining`, is unchanged. (#107)
- Alert Popup Timer's action takes a state: `undoButtonState="disabled"` holds
  it until it can mean something, such as an Abort that waits a few seconds so
  it is not pressed by mistake. Default is unchanged. (#106)
- **Switcher Item shows a count.** `hasBadge` and `numberText` put a Badge after
  the label, as on Tab Item. It takes the segment size, and its tone follows the
  label: inverted when selected, the group tone when not, disabled with the
  segment or a disabled Switcher. (#108)
- **`@stylos/ui` installs from git.** CI keeps the built package on the
  `ui-package` branch, one added commit per change on master, so a project
  outside this repository installs it pinned to a commit.
- `@stylos/ui/behaviors/tooltip` is exported, so independent HTML can give
  icon-only controls the same name tooltip.

### Changed

- **Button Icon, Switcher Item Icon and Tab Item Icon show their name as a
  tooltip.** Owner decision of 2026-12-02: the control shows its
  `accessibleName` on hover and keyboard focus. The name is written once and is
  not read twice by a screen reader. In a group it stays in view while the arrows
  move the selection. (#109)
- Text Area takes Input Text's size scale: body text is 12/14/16/20/24 with the
  taller text line height, and the block padding is derived so that a one-line
  Text Area is exactly as tall as Input Text. The initial three-line height
  becomes 60/76/88/108/128.
- **A component with nothing of its own to draw can be `ready` without Figma.**
  Its contract gives the reason in `figma.not_drawn` (STD-05). Mark is the only one.
- **Colors has moved to its own repository,
  [arturtrifonov/colors](https://github.com/arturtrifonov/colors)**, with its
  server and its Figma plugin; its history is there. The site links the hosted
  editor, every site build still publishes the Stylos snapshot at
  `colors/stylos.json`, and `npm run colors:review` checks a Colors draft.
- **The plan is rewritten, and its proof stage is cancelled.** Owner decision of
  2026-12-15. `0.4.0` was to be a test screen built by an agent from published
  artifacts, with a `registry.json`, a consumer skill, a consumer lint config and
  a preview bundle; Stylos is already built on in real products, so none of it is
  planned until a consumer without access to this repository exists.

### Fixed

- A wrapper around Switcher Item Icon or Tab Item Icon hid the selected segment
  and the group's focus ring. Their own tooltip needs no wrapper. (#109)
- Tooltip no longer overwrites its trigger's `data-state`, `data-value` and
  `dir`, which a disabled Button and Tabs rely on, and opens when keyboard focus
  moves straight from another tooltip's trigger.
- A closed Tooltip no longer catches clicks. Its positioner stayed where the
  tooltip last stood, at full size, and covered the controls underneath; it now
  takes no pointer itself, and an open tooltip stays hoverable. (#95)
- A Tag's long label ends in an ellipsis instead of running out of the tag. A
  static Tag no longer grows past its container or the room its siblings leave in
  a row; a short label is unchanged, and Tag Interactive keeps its label whole,
  as its contract says. (#96)

## [0.3.0] — 2026-11-03

Completes the Stage 5 acceptance that 0.2.0 deferred, for the 48-entry core.
Every urgent starting-set contract is **ready** after owner review. The package
remains private and UNLICENSED, consumed as a git dependency.

### Acceptance and known limitations

- **Evidence:** a fresh expanded-core regression (3,306 packaged SSR cases,
  6,612 browser renders, no axe violations, every incomplete check determined by
  hand); a guided Linux Chrome + Orca walkthrough run twice by the owner; a
  Figma comparison of waves 1–6 (1,408 variants, every size within 1 px); and
  contrast on every variant in both themes, reduced motion, reflow at 320 px and
  forced colours. The hand-off and its records are
  [packages/ui/verification/0.3.0.md](packages/ui/verification/0.3.0.md).
- **Known limitations:** in the light theme, white text on the warning, danger
  and success fills of Button and Tag reaches 3.1–3.4:1, and their danger
  outline 4.47:1 — palette roles, left to the Colors project. Switcher's
  segments neither wrap nor shrink, so four medium segments overflow a 320 px
  viewport. In Orca's browse mode, arrows still stop once on a control's label
  text ("blank") and leave radio groups to focus mode — Orca's handling, not the
  markup. Alert announcement is verified in the accessibility tree; the owner's
  Orca confirmation is pending. No full-product accessibility claim follows
  from this release; the proof screen is 0.4.0.

### Figma library

- The Figma version marker is retired: `meta/version` is not kept, and
  `tokens:check` no longer compares a Figma record with `package.json`. Stylos /
  Styles and Stylos / Components are published with this section as the publish
  description.

### Compatibility

- **Breaking:** Table Cell Heading reports `onsortclick` and `onfilterclick`
  instead of one `onclick`. Hand-written Dropdown Item Checkbox and Toggle rows
  wrap the control and label in `.stylos-dropdown-item-line`, replacing
  `.stylos-dropdown-item-content`. Hand-written fields name their input from a
  `span[data-label-text]` by `aria-labelledby`. The rest is additive.

### Added

- **Tab Item Icon**, an icon-only tab matching its own Figma set: a
  square tab named by a required `accessibleName`, with the Tab Item states
  and an optional Badge that widens it.
- Tabs Horizontal moves tabs that do not fit into a Dropdown behind a
  "More tabs" trigger, keeping the selected tab in the row; choosing from the
  menu selects the tab and moves focus to it. `dropdownBehavior` accepts
  `sameWidth: false` for compact triggers.

- **Switcher Item Icon**, an icon-only segment for Switcher matching its
  own Figma set: a square native radio named by a required `accessibleName`,
  with the Switcher Item states and a 14–22 px icon.

- Input Text accepts native `type="text|password|email|tel|url"`, defaulting to
  text. Password masks the existing input; supported type changes preserve its
  string binding and DOM structure. Update the contract, generated Controls,
  HTML previews and native form verification.

- Accordion and Accordion Header accept `expandIcon="chevron|plus|dropdown"`
  with paired collapsed/expanded marks. Accordion adds `headingLevel` for its
  native section heading, independent of visual size.
- **Categorical colours for every palette hue.** Each hue group except `mono`
  now has bold and subtle surfaces with all four states, text, background and
  border roles — 242 roles in total, for example
  `--stylos-color-surface-subtle-special-violet-default` and
  `--stylos-color-border-special-violet`. They are generated from one authored
  scale, `tokens/_special.yaml`, which starts from the `warning` steps
  (FND-COLOR-14, superseding FND-COLOR-13). They are not exported from Figma or
  imported, so a new hue group gets the whole family automatically.
- **Any Material Symbols icon.** The build draws the whole catalogue of about
  3,900 marks. Import one from `@stylos/ui/icons/<name>` and pass it to
  `registerIcons`; after that, `<Icon name>` resolves it anywhere. Static HTML
  uses `@stylos/ui/icons/<name>.svg`. Bundles carry only imported marks, and the
  31 marks components already use resolve without registration
  (FND-ICONS-14, superseding FND-ICONS-08). `registerIcons`, `resolveIcon`,
  `RegisteredIcon`, `IconDrawing` and `IconName` are exported.

### Changed

- Remove DOM wrappers that had no job, without changing rendering. Button
  loses its label span and icon slots; Button Icon, Button Inner, Tag and Tag
  Interactive lose their icon slots. Checkbox, Radio and Toggle Input draw on
  their root span instead of a separate surface element, and the Label
  variants set their text directly. Dropdown Item rows lose their leading,
  check, arrow and control slots. Select drops its adornment overlay, empty
  side groups and nested value and clear spans, and is now structured like
  Input Text. Modal and Drawer lose their close and action wrappers, Alert and
  Accordion Header their icon slots, Alert Popup Timer its inner header row,
  and the table cells their icon and action wrappers. Icons render directly:
  Figma's optical overhang comes off the padding on the icon's side
  (`data-leading-icon`, `data-trailing-icon`) or from a negative logical
  margin. Independent HTML follows the same structure.
- **Breaking:** Table Cell Heading reports `onsortclick` and `onfilterclick`
  instead of one `onclick` that the consumer told apart by a
  `data-table-action` wrapper.

- Align Tabs Horizontal and Tab Item with the finished Figma set. A tab is one
  button: label text, Icon snippets and a size- and state-matched Badge render
  without wrappers. The row hangs its outer label padding, spaces tabs 1 unit
  apart, draws its bottom line inside and corrects the small/large band and
  large indicator. Hover and press surfaces follow selection. Keyboard focus is
  a frame around the row in the field focus treatment; tabs draw no ring of
  their own. The indicator is one anchored pseudo-element that travels like
  Switcher's (instantly in Firefox until bug 1924226). Medium replaces extra
  small as the default size and panels render after the row. Mark Tabs
  Horizontal, Tab Item and Tab Item Icon ready after owner review.

- Align Switcher and Switcher Item with the updated Figma set. Primary groups
  get a primary border and primary unselected labels; segment gaps follow
  1/1/2/3/4, icons 14/16/18/20/22 with the trailing overhang mirrored, and
  segments gain pressed, selected-hover and tone-specific disabled surfaces
  with micro transitions. A segment is now its label and radio only: label
  text and Icon snippets render without wrappers, and selection styling
  follows native `:checked` instead of `data-is-selected`. Medium replaces
  extra small as the default size. With CSS anchor positioning the selected
  surface is one group indicator anchored to the checked segment, without
  extra DOM or script. It slides (220 ms, `enter` easing; immediate with
  reduced motion) where the browser animates anchor changes, currently
  Chromium; Firefox moves it instantly until bug 1924226 is fixed. Without
  anchor positioning the segment changes in place. Keyboard focus is drawn on the
  whole group, the tab stop, with the field focus effect and a primary
  border; segments no longer draw their own focus ring. Mark Switcher,
  Switcher Item and Switcher Item Icon ready after owner review.

- Mark Text Area ready after its owner-directed review. Align with Figma:
  Georama typography, five-size spacing, Label messages and 10/10/12/12/14 counter text. Default to Medium,
  hide placeholder and counter, and remove empty decoration wrappers. Keep the
  native textarea, resize, overflow and form semantics; derive an optional live
  counter from value and numeric length limits.
- Remove Input Search validation from its contract, wrapper, Controls and HTML
  previews. Input Text validation now reserves its complete square glyph slot
  without optical compensation. Text Area validation overlays the content,
  with the same glyph/backdrop alignment, without shrinking the text area.

- Mark Input Search ready after owner review of its Input Text alignment,
  compact DOM, native clear action and five-size geometry. Update its contract,
  accessibility conditions, provisional API migration notes and readiness
  documentation; five urgent starting-set contracts remain draft.

- Align Input Search with Input Text: medium size and no placeholder by
  default, shared compact field structure and styles, native ellipsis, a
  permanent Search icon, and Button Inner clear action for filled editable
  values. Clear updates binding, emits input/change and restores focus.
  Remove the draft-only configurable trailing icon props; document the new
  behaviour and refresh HTML previews and the interactive Storybook example.

- Simplify Input Text's DOM: remove the shared adornments overlay, merge the
  leading icon's two containers, and omit absent side groups. A plain labelled
  field uses four elements instead of seven. Keep the full native input hit
  area, optical geometry, descriptions and focus effects; refresh and clean up
  reserved text padding when optional parts mount or unmount.

- Mark Alert Inline, Alert Popup, Alert Popup Timer and Progress Bar ready after
  component review; keep release-wide accessibility and publication gates open.
  Remove redundant Close wrappers from all three alerts and correct Popup's
  elevation from 6 to the Figma and foundation level 4.

- Align Alert Popup Timer with its refined five-size Figma component: neutral
  surface, level-4 shadow, subtle counter, matching-size Undo and Close, separate
  header gaps and a fixed 8-unit Progress Bar. Add `size`; remove legacy `type`
  and `hasHeading`. Default `hasCloseButton` to `false`. Replace formatted
  `timerText` and independent `progressValue` with numeric `duration` and
  `remainingTime` in seconds, deriving both the counter and remaining fraction.
  Add an optional localized `timeUnit` suffix. Replace the Timer review/test
  pages with one manually controlled countdown example.
  Update its contract, documentation previews and review stories together.

- Simplify Progress Bar to match the updated Figma component: an 8-unit primary
  track, optional compact label and continuously moving striped `value="unknown"`
  treatment with a static reduced-motion alternative. Known completion follows
  externally supplied values without an artificial transition duration.
  Remove its type, icon and skeleton-state props; timer alerts reuse this API.
  Add optional `labelWidth` with tabular numerals to keep percentage updates
  from resizing the track, and explicitly constrain native track geometry.
- Alert Inline accepts the same five `size` presets as Popup. Both variants
  share one CSS sizing profile, including matching-size primary and secondary
  actions. Remove Inline's unsupported Undo props and action. Match Inline's
  updated base background, default border and elevation 1.
- Refresh the Figma font collection and text-style record, including even
  heading and code line heights. Components and content typography consume
  the updated shared tokens under FND-TYPOGRAPHY-14.
- Align Alert Popup's five sizes with the current Figma composition. Match
  icon and close slots to the heading's first-line height and remove the
  redundant heading row.
- Accordion and Accordion Header are ready after the owner's component review;
  the other ten urgent starting-set contracts remain draft. Update the
  contracts, package guide, review evidence and generated workshop status.
- Dropdown list padding now uses `gap/g-0_500` (4 px) on all sides at every
  size, matching Figma. The existing six-and-a-half-row formula gives default
  maximum heights of 186/225/264/303/342 px for XS/S/M/L/XL.
- **Breaking:** `--stylos-color-surface-special-<hue>` is withdrawn. Use
  `--stylos-color-surface-bold-special-<hue>-default`, which in light mode is
  one step lighter (600).
- `text/special/<hue>` keeps its names. In dark mode it moves from step 700 to 800.
  This affects Indicator Special dots in dark mode only.
- The `color` collection is re-imported from Figma. In light mode, `warning`,
  `danger` and `success` bold surfaces and their text and border roles move one
  step lighter. A `color` import now drops Figma's special variables and warns
  where they differ from the generated family.
- Icons are generated by `npm run ui:generate`. `npm run icons:import` and the
  committed `assets/icons/svg/` are removed. The manifest's `icons` list is now
  `registered`.
- FND-COLOR-08 names its exception: a disabled special surface drops its hue,
  like every disabled surface.

### Fixed

- In forced colours, the selected Switcher segment keeps its label, filled
  Buttons and Button Icons keep their shape, Loader stays visible and Progress
  Bar shows its empty track.
- Under reduced motion, checkbox and radio marks no longer transition.
- Dropdown's list has the bottom padding Figma gives it — 4 / 8 / 12 / 16 /
  20 px from extra small to extra large, 4 px above the first item as before —
  so every Dropdown, Select and menu panel matches Figma's height.
- Orca no longer says "blank" between a checkbox, radio or toggle and its
  label text. Checkbox, Radio and Toggle Label and Text, and Dropdown Item
  Checkbox and Toggle lay the control and its text out inline instead of as
  flex items, which Chrome reported as separate lines; rendering is unchanged.
  Decorative pseudo-elements carry empty alternative text (`content: "" / ""`).
- Fields no longer repeat their visible label in `aria-label`. Input Text,
  Text Area, Input Search and Select name themselves from the label text by
  `aria-labelledby`, and Dropdown rows from their label text, so Orca stops
  reading every label of a Drawer, Modal or menu as stray text when it opens.
  Label adds `labelTextId`; Checkbox, Radio and Toggle Input add `labelIds`.
- Alerts are announced once when they open, in Orca too, also when several
  open together. Alert Inline, Popup and Popup Timer speak through a visually
  hidden announcer that receives one text — heading, then content; Timer its
  heading only — instead of making their section the live region. Orca
  dropped all but the first of the insertions an opening section produced,
  usually a button. A closed alert stays in the DOM, empty and visually
  hidden; the section keeps its `status` or `alert` role and its heading as
  its name, with `aria-live="off"`, so buttons and Timer's counter are never
  announced. The announcer empties itself after 7 seconds.
- A table header holding sort or filter buttons is named by its text alone,
  not "Amount Sort by Amount".
- Select's clear button shows its own focus ring; the field no longer shows
  focus at the same time.
- Text Area's counter is described in words, "13 of 40 characters";
  `counterAccessibleText` translates it.
- **Breaking for hand-written HTML:** Dropdown Item Checkbox and Toggle rows
  wrap the control and label in `.stylos-dropdown-item-line`, replacing
  `.stylos-dropdown-item-content`.
- Drawer's content region is a tab stop only while it holds nothing focusable.
- Dropdown Item Toggle's switch now overhangs the row's start edge as Dropdown
  Item Checkbox's box does. A rule whose effect depended on stylesheet order
  had left it 2 px further in, closer to its label.
- Leading and trailing icons in Button, Tag and the text fields overhang toward
  the outer edge in right-to-left layouts too; the overhang used physical
  `left` and `right`.
- Align Accordion insets, header/content spacing and optical icon placement
  with the reviewed Figma geometry; prevent clipped title descenders and
  double borders between consecutive sections. Remove the built-in disclosure
  icon wrapper. Disclosure stays immediate, and the Review playground no
  longer runs scripted interactions on load.
- Release verification checks Accordion's `headingLevel` against its native
  heading tag in both server and browser readers.
- Emit explicit dark token values for `[data-theme="dark"]` on any element,
  including a section inside a light page. Preserve root-level automatic theme
  selection and rebind all semantic colours, shadows and focus effects locally.

## [0.2.0] — 2026-10-17

The first code implementation release: Svelte 5 components, independent CSS,
generated tokens and workshop examples for the current starting set. There are
47 implemented entries, including the 46-entry core and Tag Interactive.
The package remains private and UNLICENSED, with the existing git consumption
path; this release does not publish to npm or select a new distribution channel.

### Release decision and deferred acceptance

- **Owner-directed early release:** merge and ship the implementation now. All
  unfinished Stage 5 checks move to **0.3.0**: fresh expanded-core browser evidence,
  18 incomplete axe determinations, Linux Chrome + Orca, full visual/contrast and
  interaction/composition review, and Figma synchronization/publication verification.
  The former 0.3.0 proof/consumer-material stage becomes **0.4.0**, with follow-up
  0.3.1 work becoming 0.4.1. The complete acceptance hand-off is
  [packages/ui/verification/0.3.0.md](packages/ui/verification/0.3.0.md).
- The twelve urgent contracts remain **draft**, including their three dependency
  components. APIs and provisional translations may change. Alert Popup Timer is
  a controlled view; its consuming application owns timing, pause, expiry and undo.
- Prior browser evidence records 4,638 renders, zero detected violations and 18
  incomplete checks; those results describe their original inputs, not a new
  release-commit browser run. No full accessibility or pixel-parity claim is made.

### Figma library

- Figma publication and version synchronization are deferred to 0.3.0 acceptance.
  The last real exported marker remains 0.1.0; it is not rewritten to imply a
  publish. Token validation emits a visible warning for exactly the system
  0.2.0 / recorded-Figma 0.1.0 pair; other mismatches still fail, and strict mode
  rejects the warning. Token integrity checks remain in force.

### Compatibility

- Breaking component consolidations and registry identity changes are named in
  the entries below. Consumers should pin this release and follow the package
  guide when migrating Button and Tag variants or icon snippets.

### Added — 2026-10-17 (urgent starting set, draft)

- Bring Accordion, Alert Inline/Popup/Popup Timer, Input Search, Progress Bar,
  Switcher, Tabs Horizontal and Text Area into the starting set, with Accordion
  Header, Switcher Item and Tab Item as compositional dependencies. Write
  provisional contracts against the current Figma references and retain `draft`
  explicitly; no readiness assessment or release is implied.
- Add Svelte wrappers, independent token-based CSS and Default workshop examples.
  Reuse native form editing and radio selection, implement disclosure and tab
  keyboard interaction, expose notification actions and a controlled timer view.
  The host owns notification placement, lifetime, timer updates and undo.
- Split the generic Alert inventory identity into its three concrete components
  and rename Progress to Progress Bar. Update composition references and core
  membership; the previous acceptance evidence must be repeated for the new set.
- Share field styles with Search and Text Area; correct the unavailable string
  font reference to the existing normal family. Add expand-more/less marks to the
  existing Material Symbols preset.

### Fixed — 2026-10-14 (acceptance review)

- Cover variants behind visibility gates, forward Dropdown group args and use shared table fixtures with native data rows. Verify exact class tokens and variant attributes against the fresh packaged entry in both rendering passes. Rebuild and fingerprint source inputs plus dist bytes, and reject changed, malformed or stale evidence. Record deferred runtime errors/warnings, require loaded Georama faces, include WCAG 2.1 A rules and wait for surface motion before axe. Preserve UTF-8 uploads and return useful missing-report and size-limit errors. Normalize boolean defaults in the registry loader so component-page examples share the fix.
- Enable relative TypeScript import rewriting in the UI package build. Packaged wrappers and behaviours now reference emitted `.js` modules instead of absent `.ts` files.

### Added — 2026-10-13 (Stage 5 acceptance)

- Add reproducible core-set acceptance derived from the plan and registry: check generated props, built wrappers, independent CSS/font exports and every variant combination, with individual boolean checks. Run server rendering in CI and provide a browser harness for both themes, Default-example axe scans, CSS-only samples and representative keyboard/assistive-technology compositions. Reject stale or failing browser evidence and record the remaining Chrome/Orca manual evaluation separately. Remove tracked Svelte packaging scratch output and ignore it on rebuild.

### Fixed — 2026-10-13 (quoted boolean defaults)

- Project quoted boolean defaults as booleans in Storybook Controls and static previews. Dropdown Checkbox/Toggle rows now omit their additional text by default and their static previews render; variant strings such as `"false"` retain their existing meaning.

### Added — 2026-10-12 (Modal and Drawer)

- Add Modal and Drawer with one shared frame, five verified sizes, native dialog interaction, localized actions and controlled visibility. Reuse Button, Button Inner, surface Motion and the medium/absolute scrollbar. Modal uses level 6 and blocks the page; Drawer follows owner-confirmed level 5, leaves the page operable and scrolls its content. Preserve anchored child ownership and dismissal, focus return, interrupted exits and reduced motion. Hide the footer completely when all actions are absent. Include compact Default and Form examples and independent static previews.

### Changed — 2026-10-12 (Workshop navigation)

- Group Storybook components by their verified Figma pages, preserving existing story URLs and keeping Default followed by Icons playground within each component.

### Added — 2026-10-12 (Table core)

- Add Table Cell Heading/Text and Table Row Head/Body from the verified Figma designs, with five density profiles and a medium default, mirrored alignment, optional icon and qualifier, tabular numerals, header constraints, banding and dividers. Preserve native table semantics, column associations and full strings; reuse Button Inner for sort/filter actions and shared Motion for browser hover. Include compact Table and Icons playground examples and native static previews.

### Added — 2026-10-12 (Dropdown navigation)

- Add Dropdown Item Parent with five verified Figma sizes, a fixed right arrow, decorative icon snippets and native keyboard/disabled states. Reuse shared row geometry, focus and Motion. Add native action mode to Dropdown Item Default for navigation leaves and the existing Back band; keep Select's option mode as the default.
- Add navigation inside one Dropdown with named levels, focus and scroll restoration on Back, disabled-row skipping, keyboard shortcuts, dismissal and value selection only at leaves. Reuse Zag Popover, shared layer-3 entry and scrollbar. Slide levels out then in across their own width, using shared Motion timing and animated height over one continuous surface, preserving interrupted presentation and reduced motion; include compact Nested navigation and Icons playground examples and independent CSS/static previews.

### Changed — 2026-10-11 (Dropdown entry)

- Increase the shared layer-3 entry shift from 8 to 16 px through the existing gap token, making upward travel clearer for Dropdown and Select while preserving scale, timing and opacity-only exit.

### Added — 2026-10-11 (Select)

- Add Select with five Figma size profiles, bindable single value, clear action, validation, read-only and disabled modes. Compose Label, Button Inner and Dropdown; reuse Input Text field CSS and Dropdown selection/motion. Native form integration supports submission, required validation, autofill, fieldset disabling and reset. Include independent CSS, static previews, Default, Icons playground and a compact Form example.

### Added — 2026-10-11 (Dropdown control rows)

- Add Dropdown Item Checkbox and Toggle with five Figma sizes, bindable binary selection, associated descriptions, disabled states and full-row labels. Reuse native Checkbox/Toggle controls and shared Dropdown row CSS; Toggle supports leading and trailing placement. Add a group content role and Zag Popover adapter for persistent native-control panels, with shared layer-3 motion, dismissal, focus order and form integration. Include compact interactive examples and independent CSS/static previews.

### Added — 2026-10-11 (Dropdown and shared surface profiles)

- Add Dropdown and Dropdown Item Default with five Figma sizes, optional content bands, icons and selection states. Add external-trigger Zag Select behaviour for single-value selection, keyboard navigation, typeahead, disabled-option skipping, dismissal and focus return, with compact Storybook examples and independent CSS/static previews.
- Add token-based native scrollbar styling and connect its small/absolute treatment to Dropdown, with standard-CSS and forced-colours fallbacks and accepted browser differences. Preserve glyphs within row text padding while retaining horizontal ellipsis.
- Define Layers depth and attachment separately from overlay ownership and order. Components declare their surface profile; shared CSS selects elevation and fixed motion profiles using existing gap tokens for every level, including level 5. Match Dropdown to Figma elevation 3 and preserve its approved entry. Edge attachment selects edge travel independently. Preserve focus/disabled effects, interrupted motion, opacity-only floating exit and reduced-motion alternatives. Document implementation details in the UI package guide; the shared overlay manager remains future work.

### Added — 2026-10-10 (Button Icon)

- Add native `ButtonIcon` with base/outline/ghost variants, five sizes and five tones, configured icon snippets, accessible action names and form integration. Reuse Button treatment CSS, focus, disabled behaviour and micro/linear Motion; retain Figma's square targets and centred Element-run icons. Include independent CSS, static previews and Default followed by Icons playground.
- Consolidate the three Button Icon registry entries into one contract with explicit Figma source mappings and update composition references and the plan. Figma sets remain unchanged.

### Changed — 2026-10-10 (Unified visual treatments)

- **Breaking:** replace ButtonBase/Outline/Ghost with `Button variant="base|outline|ghost"`, TagFill/Outline with `Tag variant="fill|outline"`, and TagInteractiveFill/Outline with `TagInteractive variant="fill|outline"`. Default treatments and other props retain their values; native semantics, token roles, geometry and Motion are preserved. Independent CSS imports and Storybook sections follow the unified names; the package guide records migration.
- Map separate Figma sets in each contract's `figma.sources`, validate complete variant coverage and verification evidence, expose every source link and adapt description-sync to exact source identity. Keep Input/Label/Text compositions separate for their distinct layouts. Remove obsolete generated styles on rebuild.
- Standardize Button icon slots on snippets, matching Link and Tag, and fix their rendering in the icon playground. Consumers passing an icon component directly must wrap it in a snippet.

### Added — 2026-10-10 (Interactive Tags)

- Add Tag Interactive Fill and Outline from the new Figma sets: five sizes, five tones, two text cases, decorative icon snippets and native button activation/form integration. Reuse Tag geometry and vertical trim, with token-based pointer states, keyboard focus, disabled semantics and micro/linear Motion. Include independent CSS, static previews and compact Default and Icons playground stories.

### Added — 2026-10-10 (Input Text)

- Add native Input Text with five sizes, bindable value, validation, read-only and disabled modes, associated Label and supporting text, decorative icon snippets and suffix. The input covers the complete field; a framework-free adapter reserves measured adornment widths. Include independent CSS, static previews and compact Default and Icons playground stories.
- Record Figma `focus/base` separately from variable exports and emit it as a composite theme-aware token. Input Text crossfades resting and focus effects through opacity with micro/linear Motion, preserving the halo size; reduced motion makes changes immediate.

### Added — 2026-10-10 (Tags)

- Add non-interactive Tag Fill and Tag Outline with five sizes, five tones, two text cases and configured decorative icon snippets. Match Figma’s medium default, fixed band heights, optical icon slots, native cap-height text trimming with a normal-line-box fallback and inside outline; include independent CSS, static icon examples and compact Default and Icons playground stories.

- Record Vertical trim in component Figma notes: enabled for Tag Fill/Outline, disabled for Button Base/Outline/Ghost, Link, Badge, Label, Tooltip and Checkbox/Radio/Toggle Label.

### Added — 2026-10-10 (Button Inner)

- Add native Button Inner with a scalable icon footprint, the exact Figma halo, outward focus ring, semantic color/size tokens and micro/linear Motion. Support configured icon snippets, action names, click callbacks, native keyboard and disabled-fieldset behaviour. Include independent CSS, a static icon example and compact Default and Icons playground stories.

### Added — 2026-10-10 (Link)

- Add native Link with two tones, five sizes, a medium default and optional snippet icons. Browser interaction supplies hover, active and keyboard focus; disabled removes the destination and tab stop. CSS follows Figma’s 20% underline offset and 8% thickness, semantic spacing and micro/linear Motion, including reduced motion.
- Add static documentation previews and compact Default and Icons playground stories, with icon selection from the active set.

### Added — 2026-10-10 (Toggle family)

- Add Toggle Input, Label and Text with five Figma-verified sizes, exact thumb SVGs and token-based geometry, typography, colors and Motion. The native switch API is binary false/true; mixed stays in Figma. Bindable selection, Space, labels, disabled fieldsets, required validity and form reset work through the native input. Each component has one Default playground and a static documentation preview.

### Fixed — 2026-10-10 (native reset)

- Wait until reset dispatch completes before updating Checkbox and Toggle bindings, so form listeners can cancel reset after a browser microtask checkpoint.

### Changed — 2026-10-10 (Loader)

- Connect Loader rotation to duration/cycle and easing/linear under FND-MOTION-06.

### Added — 2026-10-10 (Radio family)

- Add Radio Input, Radio Label and Radio Text with five Figma-verified sizes, exact selection SVGs and token-based typography, geometry, colors and Motion. Native grouping, arrows, form submission and required validity work with bindable selection and reset. Label hugs one line; Text wraps at the consumer width and supports phrasing content. Each has a single Default playground and a static documentation preview.

### Changed — 2026-10-09 (workshop)

- Replace separate property-value stories with one Default playground per component, preserving registry-derived Controls and independent static-site examples. Place Button Base’s Icons playground immediately after Default.
- Remove extra visual matrices, interaction-test pages and form demonstrations for Checkbox Input, the Checkbox family and Tooltip. Keep their Default playgrounds and Controls, including Tooltip’s live trigger.

### Added — 2026-10-09 (Button Outline and Ghost)

- Add Outline and Ghost from their verified Figma variants, sharing Base geometry, native behaviour, icon slots and local-state Motion. Include independent CSS, static previews, Default and compact icon playgrounds.

### Added — 2026-10-09 (Button Base)

- Apply the shared local-state Motion profile to Button Base surface-colour transitions using duration/micro and easing/linear, with immediate changes under reduced motion.
- Add Button Base with five sizes and tones, native interaction and form behaviour, optional component/snippet icons, independent CSS and static previews. Preserve Figma typography, focus, shadows and optical icon overhang. Provide Default and an icon playground with selections from the active icon set.

### Added — 2026-10-09 (content typography)

- Add `@stylos/ui/prose.css` to apply complete recorded body and heading text styles to HTML and Markdown output. Body text defaults to medium and supports the ten base/emphasis styles across five sizes. The export shares the `text.css` projection and rejects missing or unresolved required styles.
- Add workshop examples of the recorded text styles, headings and paragraphs. Document complete style selection under FND-TYPOGRAPHY-10, with direct font-token use limited to component implementation.
- Record the owner's approved document-spacing profile B under FND-TYPOGRAPHY-11, FND-TYPOGRAPHY-12 and FND-TYPOGRAPHY-13, with a retained Figma reference and a paragraph-spacing exception in FND-SPACING-02. Implement its logical heading/paragraph margins and document boundary resets in the content CSS generator, with Storybook checks of collapsed gaps, body sizes and wrapping headings.

### Added — 2026-10-07 (Checkbox family)

- Add Checkbox Label and Checkbox Text as native labelled compositions of Checkbox Input, medium by default. Label hugs a single line; Text fills the consumer column and aligns the box to its first line. Text supports optional phrasing content, including links whose activation does not toggle the checkbox. Both forward binding, form identity, required validity, disabled and reset behaviour. All 120 composition variants are verified against Figma typography, gaps and alignment.
- Add Checkbox Input with five verified sizes, medium by default, and bindable unchecked, checked and mixed selection. A native input supplies keyboard, label activation, disabled/required behaviour and form participation; the framework-free adapter synchronises mixed selection and reset, including cancellation.
- Replace drawing-only hover, active and focus props with browser interaction. Record web integration properties and Figma representation differences in the contract, verified against all sixty visual variants.
- Preserve the exact Figma Check/Dash assets as token-coloured masks. CSS generation and documentation previews embed their unchanged SVG bytes, keeping independent CSS self-contained. Storybook covers live form interactions and the full visual matrix; the component documentation renders its real surface. Generated Controls use registry vocabularies, including bindable selection and optional form identity.

### Changed — 2026-10-07 (Tooltip behaviour and Motion tokens)

- Import the supplied Motion export as eleven canonical tokens, preserving duration units, easing curves and Figma variable ids. Import, verification, CSS projection and the token report support duration/easing values; no delay values are invented.
- Tooltip now takes a single trigger child, manages hover and keyboard focus through Zag.js, closes on Escape and other dismissal events, and positions its overlay below the trigger by default with a `gap/g-0_500` separation, adjusting at viewport edges. Existing trigger descriptions and handlers are preserved. Standalone use migrates to a Tooltip wrapping the described control.
- Tooltip fades with the shared compact-surface Motion profile, reverses interrupted transitions and switches immediately with reduced motion. Behavioural hover waits remain separate, pending shared Timing rules.
- Generated Tooltip stories use a real trigger while retaining registry-derived Controls and variant coverage. Separate stories cover static appearance, wrapping content and browser interaction checks; regeneration preserves Storybook's watched directory.
- The documentation preview renderer handles Tooltip's content width as a CSS setting, keeping its default preview and variant samples visible after the API change.
- Verify all twenty Tooltip variants against the live Figma component, record web-specific representation differences and restore `ready`. Draw the border inside the surface so it preserves the verified dimensions instead of adding two pixels to width and height.

### Changed — 2026-10-06 (motion review)

- **Motion is Confirmed in the guide and foundations index.** The duration model uses a fixed `micro` role for small linear changes and enter/exit pairs for small, medium and large transitions, with a shorter exit in each pair. Recommended profiles distinguish local changes, surfaces and continuous rotation; opacity, translation and scale may be combined.
- **Shared motion parameters are system decisions.** The easing roles are `linear`, `enter` and `exit`; numerical values are maintained and tuned in tokens. Travel distances and scale amounts remain component decisions, with shared spatial parameters available when recurring needs justify them. The registry guide and diagnostic wording retain the existing intrinsic-animation schema; structured transition records remain open there.
- **Motion separates visual delay from behavioural waiting.** Visual sequencing adds its delay after the wait defined by Timing. The guide covers interruption, continuous motion, reduced-motion alternatives and component decisions.

### Changed — 2026-10-05 (component standard review)

- **Component standard is Confirmed and has a scope.** Remove its header exemption and display its review status on the site. Seven consecutive rules replace the longer standard, covering the contract source, required data, readiness and evidence without historical prose or placeholder sections.
- **Contract completeness and implementation readiness are separate.** The site and validator share the required-data check. Ready entries cannot omit use boundaries, sizing intent or applicable size mappings, and additionally require a Figma address and valid verification date. Text and string examples do not close their value space; components without text or a size variant need no corresponding runs.
- **Figma conventions require published components to pass checks without errors.** The standard does not require pre-publication skill runs. Checking later and finding no errors requires no corrective action; local validation does not prove a skill ran or verify live Figma state.
- **The temporary RUL-14 exception ends with confirmation of the last written Draft.** Future changes of rule meaning take a new ID and retire the previous rule.

### Changed — 2026-10-05 (accessibility review)

- **Accessibility distinguishes component evidence from full-interface conformance.** WCAG 2.2 AA remains the target; component contracts describe the conditions that implementations and consumers fulfil. A documented shipping rationale does not waive an actual failure.
- **ARIA requirements and APG guidance have distinct roles.** Findings link known source requirements and distinguish obligations and unresolved questions from observed failures. Overbroad legal assurances and implementation details leave the global guide. Accessibility is Confirmed in the guide and foundations index.
- **Implementation guides and the plan own accessibility verification.** Figma inspection provides visual evidence; frontend checks combine automation and human evaluation in representative uses, followed by assessment of complete pages and processes. The assistive-technology matrix is chosen before manual checks are designed.

### Changed — 2026-10-05 (typography review)

- **Typography selects all four line-height families and pairs matching measure keys.** Font-size ratios refer to the font-size base, independently of the spacing base. Typeface roles remain distinct even when their family values match; tracking follows the text style's case.
- **System styling changes shared weight and family tokens.** Arbitrary local weights are not allowed. Georama and JetBrains Mono are defaults with English support; a theme can replace families for its required languages.
- **Element and Object profiles are optional starting points (MAY).** The single-primary-text-role restriction and the prohibition on profiles for other levels are removed; component contracts describe their chosen mappings without claiming mandatory level defaults. Rule IDs become consecutive `FND-TYPOGRAPHY-01`–`FND-TYPOGRAPHY-09` under RUL-13/RUL-14, and current citations follow them.
- **Figma and frontend typography details leave the global guide.** Variable/style representation moves to `figma/typography.md`; the package guide describes CSS classes and consumer-applied paragraph spacing. Historical variable-name prose and the open display-width question are removed. Typography is Confirmed in the guide and index.
- **Headings use normal font width.** The frontend no longer projects historical heading width metadata as `font-stretch`; other text-style projections remain unchanged. The existing style record remains the dated source snapshot.

### Changed — 2026-10-04 (spacing review)

- **Spacing names ratios to an 8 px base, including fractional steps.** Gap examples replace size-role examples; the guide points to the token record for the supported set and resolved values.
- **Explicit padding, gaps and margins use semantic gap tokens.** Raw numbers, size roles and unaliased primitives are not substitutes. Container-distributed free space is distinguished from authored spacing, and a named optical-correction exception follows PRN-01 without allowing unrelated raw values.
- **Spacing roles alias matching scale primitives.** The guide identifies both collections and the reference relationship; the shared suffix makes it readable, while the alias keeps values in sync. Spacing is Confirmed in the guide and foundations index; its three rule IDs remain unchanged under RUL-14.

### Changed — 2026-10-04 (confirmed sizing and rule cards)

- **Sizing is Confirmed.** The foundation and its index record the approved rules.
- **Rule levels are tags aligned to the right.** MUST, SHOULD, MAY and RETIRED remain at the right edge of the card header on wide and narrow screens. Reasoning moves to a native `Why` disclosure at the bottom of the card, closed by default; rule text and notes remain visible.

### Fixed — 2026-10-04 (sizing review and rule rendering)

- **The sizing type describes how a dimension is determined.** `hug`, `fixed` and `fill` are independent of the permitted changes: a fixed dimension may use a single value, supported `size` choices or a consumer-chosen value. The level recommendation rule now explains which dimension a row governs and how component mappings override it.
- **Guideline cards preserve the order of their rule content.** Lists, labelled notes and fenced examples keep their source positions; reasoning is presented separately at the bottom.

### Changed — 2026-10-04 (sizing contracts across implementations)

- **Sizing records dimension types and per-axis adjustment permissions.** All 39 recorded sizing models migrate from a component-wide boolean to horizontal and vertical permissions based on their existing intent. The validator requires both axes and both boolean flags; component pages show the permissions separately.
- **Contract-supported changes take priority over default bindings and level recommendations.** The rules distinguish an adjustable footprint from scaling a whole component to match a reference, keep the base-8 pixel decision with an accurate explanation, and measure the above-scale exception against `dimension/size`.
- **Figma sizing and reporting procedures leave the global rules.** Scale constraints and hidden-layer inspection move to `figma/sizing.md`; the integrity-check skill owns reporting the resolved scale boundary. Former draft rules `FND-SIZING-10`–`FND-SIZING-12` leave the guide under RUL-14. Integrity-check v0.7 and reference-reconstruction v0.4 follow the revised contract; the skill distribution is rebuilt.

### Changed — 2026-10-04 (confirmed naming and guideline presentation)

- **Naming and public API rules are Confirmed.** The guide and foundations index record the approved status, and the guide points to the rule lifecycle for subsequent changes.
- **Guideline statuses sit at the far right**, separate from rule counts, on the index and document pages, including narrow screens. Status labels are larger and more prominent. Guideline text and code use the shared Georama and JetBrains Mono font stacks instead of falling back to system fonts through missing theme variables.

### Changed — 2026-10-04 (Figma conventions separated from confirmed foundations)

- **Confirmed foundations describe system requirements independently of Figma authoring.** Icon instance swaps, nested-layer handling, the dedicated-library plan and the recorded alignment work move to `figma/icons.md`. Color collection storage and effect collections move to `figma/foundations.md`; global semantic role selection and shadow composition remain in the foundations. Rule IDs remain unchanged under RUL-14's temporary exception for the guideline set before all rules are confirmed.
- **Gradients and meshes follow image-content logic for colour selection, without conversion.** FND-COLOR-03 allows their own colours without new palette variables while keeping editable fills. Component-integrity-check v0.6 stops treating those colours as missing bindings and continues to check broken references; reference-reconstruction v0.3 applies the same content exception; the skill distribution is rebuilt from source.
- **A verified Figma representation remains mandatory for `ready`.** STD-04 and STD-05 explicitly state that a code-only component cannot pass the gates. Figma authoring and inspection details move to `figma/components.md`; the registry guide and architecture document the same boundary. General rule reasoning no longer treats Figma as the system-wide authority.

### Changed — 2026-10-04 (canonical names and frontend conversion)

- **The naming guide distinguishes canonical names from frontend identifiers.** Section 3 now explains their one-to-one camelCase conversion, with `is checked` → `isChecked` and unchanged variant values. The variant rule applies to canonical names only; the package documents PascalCase component exports, camelCase props and the existing sole-slot mapping to `children`. Figma keeps the canonical names with spaces.
- **The separate `show` prohibition is removed.** Boolean names follow the positive `has` / `is` convention. Positional names now carry an explicit exception for fixed physical sides, such as `Drawer.position = right`. Text and slot suffix rules sit together in §5, and current citations follow the consecutive `01`–`22` IDs. Naming-cleanup v0.17 applies the physical-side exception and the same contract boundary; its distribution is rebuilt from source.

### Changed — 2026-10-04 (sequential naming rule IDs)

- **Naming rules are numbered consecutively from `FND-NAMING-01` to `FND-NAMING-23`**, including the retired rule, under RUL-13's pre-release exception. All current citations are updated; historical IDs in earlier changelog entries remain as code spans. The eleven section numbers stay unchanged.

### Changed — 2026-10-04 (Figma authoring conventions leave the global naming guide)

- **Assets grouping, slash paths and nested-component publishing are conventions in `figma/naming.md`.** The former draft rules `FND-NAMING-06` through `FND-NAMING-10` leave the global guide. The same applies to default layer names, matching layers across variants, sentence-case layers and the text-layer suffix (former `FND-NAMING-02`, `FND-NAMING-04`, `FND-NAMING-12` and `FND-NAMING-13`). The file remains Draft, so these blocks are removed under RUL-14's draft exception; the section numbers stay stable.
- **`FND-NAMING-01` covers public component and property names only.** Report language belongs to the reporting skill, not the naming contract. Component-valued properties are described without instance-swap terminology. Drawing controls `is focused` and `has scrollbar`, and pointer/focus preview values, live in the Figma conventions rather than the public vocabulary and order. The Figma index and registry references point to those conventions; naming-cleanup v0.16 follows both sources and is rebuilt from source.

### Changed — 2026-09-30 (global naming rules and property kinds)

- **The registry distinguishes `kind: text` from `kind: string`.** Text carries interface content; string carries an identifier or another non-text string value. `Icon.name` is migrated to string. Both generate TypeScript `string` props and retain their example stories; the validator checks string defaults and example values. The code API is unchanged.
- **Naming rule blocks describe the system independently of Figma.** Figma's property types, separate panel sections, drawing-only controls and Plugin API limitations move to `figma/naming.md`, linked from implementation notes. Contract order and controlled-group adjacency remain in `api`; panel order is a projection of that contract. The component standard and registry documentation describe the same boundary. The state vocabulary allows a condition to be represented as a boolean or a variant without making the representation its meaning, and limits `mixed` to checkbox selection.
- **`FND-NAMING-32` replaces `FND-NAMING-31`:** public code props correspond one-to-one to contract properties through a documented naming conversion. The retired rule required literal name equality, which contradicted the package's existing generator. `packages/ui/README.md` now records camelCase conversion, the sole-slot mapping to `children`, and unchanged variant values. No code API changes.
- **`stylos-naming-cleanup` v0.15 accepts `info` and `neutral` as tone names**, documents mirrored role families following `FND-NAMING-16`, `FND-NAMING-17` and `FND-NAMING-18`, and preserves string identifiers without adding the text suffix. It follows the separated contract and panel guidance. The distribution is rebuilt from source.

### Changed — 2026-09-29 (icon rules and the current preset confirmed)

- **`icons.md` is Confirmed.** Material Symbols Rounded is the current default preset. The foundation rules describe a consistent set, delivery and accessibility without requiring that source. The Icon contract and entry-point documentation follow that distinction.
- **The preset's open questions are settled.** Its Figma implementation will have a dedicated file for this preset only; creation and instance alignment remain to do. Consumers choosing other presets handle their own integration. The chosen parameters supply one optical version across the system's sizes. Filled/unfilled state pairs are outside the current preset's scope because the system has no component that uses them. The guide no longer carries these as open questions.

### Added — 2026-09-29 (local site preview)

- **`npm run dev` serves the documentation site on loopback at port 4173.** Edits to its source rebuild the generated pages and reload the browser tab. The preview uses Node's built-in server and file watcher, with no added dependencies.

### Changed — 2026-09-27 (no empty `Values` sections)

- **`color.md`, `effects.md`, `typography.md` and `spacing.md` lose their `## Values` sections.** Each said only that the values are not there. That dates from before `RUL-09`, when the reason was passed from file to file (`spacing.md` still sent the reader to `color.md` for a reason that `color.md` no longer gave). `RUL-09` now states it once, and the foundations index repeats it for the whole directory. What those sections held besides the absence has moved: the links to `tokens/palette.yaml` and `tokens/color.yaml` are in `color.md`'s *Two layers* table, with a sentence under it saying that the import stores the two palettes as one collection with two modes, which is what a reader who follows the link finds; and the note that sizes and gaps share `dimension` now opens *The scale* in `spacing.md`, outside any rule block.

### Changed — 2026-09-27 (the browser floor is not a rule of the design language)

- **`FND-ACCESSIBILITY-04` is gone, and what it said is a convention in [`ARCHITECTURE.md`](ARCHITECTURE.md) §7.** Which CSS and platform features the package may rely on is a constraint on the build, not a rule of the design language. That a browser supports a feature is never a reason for a design to use it; the only power the floor has over a design is to rule out what cannot be built. So it could never be cited as grounds for a design decision, which is what a rule ID promises — and the ID said as much itself, since `FND-ACCESSIBILITY-04` filed `:has` and `color-mix` under accessibility. What it requires is unchanged: Baseline Widely available, deliberately not a list of browsers, with a per-case exception that names the feature, the reason, and what a browser without it does.
- **Removed rather than retired.** Nothing outside the file ever cited it, and the guideline set has not had a release, so `RUL-13`'s exception applies: `foundations/accessibility.md` is compacted to `01`–`03`, and the next rule written there takes `04`. The stated 30-month window went with it. That figure is maintained by [Baseline](https://web.dev/baseline), and this repository has already seen how copied facts go stale.
- **`docs/foundations/accessibility.md` is about one thing and is called `Accessibility`.** It had held two standards under one title because both answer *may this ship?* — which every `MUST` in the set does — and defended the pairing by saying that a judgement split across two files comes to disagree, which is the argument the rule grammar exists to refute. Both other sections, what the target binds and the deferred assistive-technology matrix, were always about the target alone.

### Changed — 2026-09-27 (a principle reasons from the charter)

- **`RUL-20`: a rule block in [`docs/principles.md`](docs/principles.md) does not cite a rule and does not link into a guideline directory.** A rule names the principle it follows from in `Serves:`. If the principle names the rule back, the reasoning is a circle, and it ties the principle to the rule set of the day it was written. Nothing is lost in the other direction: `Serves:` already is that index, and unlike a list kept by hand it cannot fall behind.
- **Five pointers removed.** Four were bare links to whole files, in `PRN-01` (two of them), `PRN-02`, `PRN-04` and `PRN-05` — not citations by ID, so nothing checked them and none would have failed when its target was deleted. The fifth is in `PRN-07`: *the lowest emphasis that still meets the contrast target* no longer names `FND-ACCESSIBILITY-01`. The sentence keeps its meaning, and the principle stops borrowing authority from a rule beneath it. `RUL-11` and `RUL-20` compose here — point at a rule by ID, and from a principle do not point at one at all.
- **`npm run validate:rules` fails one now.** The `Scope:` line and an `## Open` bullet are exempt: both sit outside every rule block and neither is reasoning. The first is required by `RUL-15` to say where the neighbouring topic starts; the second may name the file a question would move to. `tools/validate-rules.mjs` now tracks the line number of every line inside a rule block, so a finding names the sentence rather than the heading.

### Added — 2026-09-27 (a principle for where emphasis goes)

- **`PRN-07`: emphasis goes to the exception, and the ordinary state stays quiet.** The system already had a louder and a quieter step at every level — Tag Fill and Tag Outline, Button Base, Outline and Ghost, `weight/base` to `weight/strong`, `bold` and `subtle` surfaces, the prominence ranks — and no rule for choosing between them. The ordinary state of an element now takes the quieter step, and the louder ones are kept for the action a view exists for, a condition someone has to notice, a change or a selection. This names what the Button Base, Button Ghost and Tag Outline contracts had each decided alone. The number is the one freed on 2026-09-24, reused under `RUL-13`'s exception for the set before its first release; `PRN-08` would have left a gap.
- **`principles.md` is *Confirmed*.** `PRN-07` answers the question that had kept it *Partial*: whether the set needs a principle about where attention goes. The file holds seven principles and no open question.

### Changed — 2026-09-25 (the foundations are drafts, and what plain wording showed)

- **A fourth file status, `Draft`: the rules are written and not yet confirmed.** The eight foundations carried *Confirmed*, and nobody had confirmed them. They are *Draft* now. `principles.md` (*Partial*) and `RULES.md` (*Confirmed*) are the two files that have been confirmed. `RUL-15`, `tools/validate-rules.mjs` and the foundations index follow. `RUL-14` gains a temporary exception: until every rule has been confirmed for the first time, with no file left in *Draft*, a rule may change in place, meaning and number included. The exception is deleted once the last draft is confirmed.
- **`FND-NAMING-15` separates two dimensions, not two word lists.** `tone` says which colour a component takes, and `state` and `validation` say what condition it is in; neither is expressed through the other. Where the same word is right on both sides — `warning`, `success` — it is used on both. The old wording forbade any shared word, and the tables in the same file broke that. `FND-NAMING-17` no longer calls `tone = disabled` in a mirror an exception to it.
- **Three rules are gone.** `FND-COLOR-13` said that something outside `tokens/` is not the palette and required nothing of anyone. `FND-EFFECTS-02` (never copy an effect value from a reference) already followed from `FND-EFFECTS-01`. `FND-EFFECTS-05` described how the six shadow stacks are composed; that is now plain text under *The shadow scale*, without the claim that each level contains every level below it, which was not true of the tinted layer. `effects.md` is renumbered `FND-EFFECTS-01`…`03` under `RUL-13`'s exception.
- **Two reasons no longer cite an intent the charter does not state.** `FND-ACCESSIBILITY-01` and `FND-TYPOGRAPHY-07` argued from "the commercial distribution in the charter". They now argue that nothing is decided about distribution, and that the target and the typeface must not be what rules it out.
- **`color.md` matches the tokens.** The palette is two collections with no modes, `palette.light` and `palette.dark`, not one collection with a value per mode. The step-per-mode example was invented and is replaced by the disabled surfaces, which really do take a different `slate` step in each mode. The role table now shows that `border` uses `default` where the other areas use `base`, and that `shadow` has only `base` and `primary`.
- **The rule grammar is applied to the rules.** Four rules were two decisions or an obligation hidden in explanation, and each second half is now a rule of its own: `FND-NAMING-18` (a contract names the family its tones mirror), `FND-NAMING-11` (a nested component says so in its Figma description), `FND-ICONS-08` (the SVG set is generated from the manifest and committed), `FND-SIZING-10` (applying the above-scale exemption states the top it read). `naming.md`, `icons.md` and `sizing.md` are renumbered in file order around them, under that temporary exception. `FND-NAMING-27`'s departure into the derived band is an `Exception:` line. Token values are gone from the prose of `effects.md`, `typography.md`, `sizing.md` and `icons.md` (`RUL-09`). Restatements became citations (`RUL-11`): positional names in `icons.md`, the registry `id` in `naming.md`, the gap rule in the foundations index, the `warning` definition in `accessibility.md`, and the Element/Object boundary in `FND-TYPOGRAPHY-09`. `RUL-12`'s statement is one decision.
- **Stale text is corrected**: the "two meanings of `base`" in the foundations index, the `FND-NAMING-28` example that §10 had overtaken, and a "dead path" in `typography.md` that never named the path (`Text Size / [measure]`).

### Changed — 2026-09-24 (the guidelines in plain English)

- **[`docs/RULES.md`](docs/RULES.md) gains `RUL-19`: a rule and the text around it are written in plain English that a reader with B2-level English understands on the first reading, without losing precision.** The exact technical term stays; one idiom or metaphor per rule is the most a rule may carry. It is checked in review, and rewriting the existing set against it starts here.
- **`PRN-07` is gone.** It said that where a design and WCAG 2.2 AA disagree, the design changes — which `FND-ACCESSIBILITY-01` already required as a **MUST**, so the principle decided nothing a rule did not. Three metaphors (a floor, a trade, a bar) hid that, and its last sentence allowed exceptions to the bar it said could not be traded. The one useful thought is now a plain paragraph in `FND-ACCESSIBILITY-01`, and neither that rule nor `FND-ICONS-11` names a principle in `Serves:` any more. It was removed rather than retired, under `RUL-13`'s exception for the set before its first release. `principles.md` holds six principles. (The number was reused on 2026-09-27 for a different principle.)
- **Every written guideline was reworded to `RUL-19`**: the eight confirmed foundations, `principles.md`, `RULES.md`, `components/STANDARD.md`, `charter.md` and the four directory indexes. Long sentences are split, stacked metaphors and idioms are replaced with the literal claim, and rare words give way to common ones where the common word is exact. **No rule changed meaning**, so every ID stays (`RUL-14`); rule titles changed where the old one needed decoding, such as `PRN-04` "Meaning binds, not appearance", which is now "A binding follows meaning, not appearance". The places where plain wording showed a rule that is wrong, stale or a duplicate were not fixed in this change. They were collected for a decision instead.

### Added — 2026-09-15 (the guidelines are on the site)

- **[`build/guidelines.html`](https://stylos.arturtrifonov.com/guidelines.html) and a page per document.** The site published the inventory — 114 component contracts — and not the language they are instances of. This is the other half: one index over the whole set, and a page for each of the 61 documents, rendered by `tools/build-guidelines-view.mjs` and reached from the header nav and a card on the front page.
- **Every file is rendered, `Yet to fill` included.** Fifty of the sixty-one hold a scope line and nothing else. That is the system before alpha, and it is the point rather than an embarrassment: a file with a scope and no rules says a decision belongs there and has not been made. The index leads with the tally — 120 rules, 22 with a check, 11 files written, 50 yet to fill — because readiness is what the page is read for. A page showing only the finished eleven would answer "what is decided" and lose "what is left".
- **A citation is a link now.** The grammar of `docs/RULES.md` exists so a contract, a skill or a test can cite `FND-COLOR-08` and have the citation checked; until now it resolved only for a reader with the repository open. Every rule is an anchor on its document's page, and every ID written as bare text anywhere in the set is rewritten into a link to it — never one inside a code span, which is a specimen rather than a citation.
- **Links out of a guideline go somewhere that exists.** A document written to be read in a repository links to `theming.md` and to `tokens/_naming.yaml`; the first becomes the other document's page, the second becomes the file on GitHub where `package.json` records a repository, and is left alone where it does not.
- **`tools/lib/markdown.mjs`** renders the subset the documents use — paragraphs, tables, lists, fences, headings, and four inline forms. Not a Markdown implementation: the input is eleven files written to one grammar, so the subset is closed, and a parser dependency is the kind that arrives with a hundred files to render eleven. **`tools/lib/guidelines.mjs`** is the model, and it reads through `validate-rules.mjs` rather than beside it — a second reader of the same grammar is a second answer waiting to disagree with the first.
- The pages carry no script, like the component pages, so the tree still reads from a `file://` mount with nothing running.

### Changed — 2026-09-15 (colour, reviewed and cut down)

- **Figma can bind a variable and reduce its opacity in one value, and the shadow colours stopped being literals.** `color/shadow/base` is `palette/base/black` at 3% in light and 83% in dark; `color/shadow/primary` is `palette/indigo/700` at 4% and `palette/indigo/50` at 24%. Both arrive as a Figma composed colour — a binding plus an opacity — and are stored as `ref` **and** `alpha`, the first tokens in the set to carry both. The alpha recorded is the opacity applied at that binding, not the composed result, because `resolve()` multiplies an alpha in on every hop. Re-resolving the stored form reproduces the exported colours exactly.
- **The dark shadows changed by more than their storage.** `shadow/base` was white at 3% and is now black at 83%; `shadow/primary` was `#b2bff8` at 4% and is now `indigo/50` at 24%. A shadow in dark mode is a dark shadow.
- **`FND-COLOR-09` is now the whole of translucency**, in one sentence: a colour with transparency is a palette step and an opacity beside it. It replaces a rule that required the opposite — the shadow colours stored flattened — whose reasoning was a Figma limitation that has since gone. A workaround had been written into the design language and outlived the thing it worked around.
- **The slot layer is gone**, from the guideline and from the build. No rule said a role belonged to one of five hue groups; the CSS build asserted it anyway, synthesised 65 `--stylos-slot-*` properties per scope to express it, and failed on a colour decision that broke nothing. Nothing consumed those properties. Roles now reference palette steps directly, the output is 892 custom properties instead of 957, and the one naming claim that survives is checked: a role with a `special` segment is the hue it names (`FND-COLOR-08`).
- **`mode_dependent` is gone.** A role taking a different step per mode had to be listed in `tokens/_naming.yaml` or the build failed. It asked a designer to repeat in YAML what the export already stated, there is no such flag in Figma to read it from, and choosing a different step per mode is the point of the two-layer model rather than an anomaly to authorise. The rule, the declaration and the check in `lib/verify.mjs` all went.
- **`color.md` describes how the roles are actually organised**, which it never did: five areas by what a colour paints — `surface` the fill of something tangible, `text`, `background` the ground the interface sits on, `border`, `shadow` — and inside them a second cut by intensity, tone, prominence, state or type. **`FND-COLOR-06`** requires a role to be named for what it paints; **`FND-COLOR-07`** separates a surface from a background, which is the distinction the two are always confused across.
- **Four rules left the file.** The dark palette being authored is a fact about the palette, not an obligation, and is a sentence under *Two layers* now. Sampling a colour and adding a one-off variable were two halves of one rule and are `FND-COLOR-03`, with a stated exception for gradients and meshes, which are placed as images. The customization boundary went with the slots: there is no client and no mechanism to describe. Recolouring a component's inner layers was never a colour rule — it is recorded as an open question in `docs/components/README.md`, since `STANDARD.md`'s scope does not take it either.
- **`color.md` was renumbered `FND-COLOR-01`…`FND-COLOR-13`**, contiguous, under the new RUL-13 exception for the guidelines' first release.
- **The palette group holding black and white is renamed `mono`.** It was `base`, which is also the neutral tone and the first prominence in `color` — separate namespaces, so nothing ever resolved wrongly, but one word doing two jobs in every conversation about it. Imported: `palette/base/{white,black}` were withdrawn by name, `palette/mono/{white,black}` took their place, and the two roles that reference the group — `background/base` and `shadow/base` — followed. Nothing else in the 288 palette steps or the 110 roles moved. `FND-COLOR-01` names what the group holds rather than what it is called, so it reads the same on both sides of the rename.
- **The guideline stopped counting roles.** The area table carried a count per area and the prose carried two more. A count is a fact about today's token set, not about the structure the file describes: adding roles inside the same shape would silently falsify a document nobody had reason to reopen. `npm run tokens:report` counts.
- **Figma is not mentioned in the colour guideline any more.** Six sentences explained the design in terms of what Figma could and could not do. A foundation states the model; where the model is implemented is `tokens/README.md`'s business.

### Added — 2026-09-15 (a retired rule keeps its number)

- **`RETIRED` is a fourth level** in [`docs/RULES.md`](docs/RULES.md), beside `MUST`, `SHOULD` and `MAY`. `RUL-14` used to say a deleted rule leaves no trace and no tombstone; it now says the block stays in place, with its number, its statement in the past tense, the date and the reason. Someone arrives at a rule from a review comment or a contract written last month and asks whether it still holds — a file that has never heard of the ID answers that it never was one. `RUL-13` gains the matching exception: until the guideline set's first release a file's numbering may still be compacted, which is what `color.md` did here.
- `npm run validate:rules` reads the new level, so a retired block is still a rule block and still owes its `Why:`.

### Fixed — 2026-09-15 (the links the spec purge left behind)

- **Eighty-one links into `docs/specs/` and `docs/decisions/` no longer point at deleted files.** The directories went on 2026-09-10 and the citations did not. A retired spec or decision now keeps its number as bare text — `SPEC 0009`, `ADR 0002` — because the number is still a handle into git history and a link that 404s is not. Where something in the tree does carry what the citation was reaching for, the link points there instead: `README.md` and `tools/README.md` cite `ARCHITECTURE.md` §1 for the one-directional Figma rule, `CLAUDE.md` cites it for the frontend stack, and `docs/components/registry/README.md` cites `tools/README.md` for the page generator.
- **Four documents stopped claiming directories that do not exist.** `ARCHITECTURE.md` listed `docs/decisions/` as a source of truth in §1 and again in the §6 hierarchy; architectural decisions are recorded in `ARCHITECTURE.md` itself, and its row now says so. `docs/README.md` listed `specs/`, `decisions/` and `research/` — the third has never existed in this tree. `PLAN.md` said things to be built get a work order in `docs/specs/`; they are sequenced in `PLAN.md` §4 and §9, and nothing replaces the work orders.
- **`ARCHITECTURE.md` §5 records what the purge cost.** Most citations were provenance and lose nothing by being unlinked. Four are load-bearing and now point at content that exists only in git history: the props ↔ `api` mapping rule behind the `0.2.0` gate (SPEC 0009 §3), the independent CSS export (SPEC 0010 §2.2), the emitted icon shape (SPEC 0012) and ADR 0002's revisit clause, which `PLAN.md`'s risk table leans on. Named rather than papered over.
- `docs/foundations/color.md` and `docs/foundations/effects.md` are not in this change — their spec links are fixed in the colour branch, which is already rewriting both files.

### Changed — 2026-09-10 (every rule is a rule block)

- **The eight foundations, `docs/components/STANDARD.md` and the editorial rules are written in the rule grammar.** 124 rules now carry an ID, a level and a `Why:`: `FND-COLOR-*`, `FND-NAMING-*`, `FND-SIZING-*`, `FND-TYPOGRAPHY-*`, `FND-ICONS-*`, `FND-EFFECTS-*`, `FND-ACCESSIBILITY-*`, `FND-SPACING-*`, `STD-*`, `RUL-*`, `PRN-*`. They had been carried over from the pre-grammar documents unadapted — normative prose with nothing to cite and nothing to check. **No rule changed meaning**; what changed is that each one can now be pointed at, and a citation that stops resolving fails `npm run validate:rules`.
- **Reasoning is now attached per rule.** Most bullets carried none — the `Why:` on each was written from the reasoning the document already gave, or from the decision the rule plainly rests on. Where a document argued a case at length (the dark palette, the icon instance, the SVG-over-font decision, the eleven naming bands), the argument stayed put as the rule's body.
- **`naming.md` keeps its eleven numbered sections**, because contracts, skills and `lint-registry.mjs` cite it as `naming.md §N`. Rules sit inside those sections, so both the old section citations and the new IDs resolve.
- **Restatements became citations** (RUL-11): `typography.md` cited `naming.md` for the full-word size values instead of repeating the rule, `sizing.md` and `typography.md` cross-cite on the Element/Object boundary, and `effects.md`, `color.md` and `typography.md` cite RUL-09 rather than each restating that values are not transcribed.
- **The last two editorial rules moved out of `docs/README.md`** into `RULES.md` as `RUL-17` (a skill is the source for its own operation) and `RUL-18` (a gap is stated, never filled); the section is now a four-row pointer, since two of the four were already RUL-09 and RUL-11.
- **`Serves:` lines appear for the first time**, now that `docs/principles.md` exists — 24 rules name the principle they follow from, which is what makes the principles readable as something other than a preamble.
- **`validate:rules` counts review-only rules per file** instead of listing one report line per rule. At 124 rules the per-rule lines buried the per-directory summary; which rules they are is a question for the file.

### Added — 2026-09-10 (the design principles)

- **[`docs/principles.md`](docs/principles.md) holds seven principles**, `PRN-01` to `PRN-07`: the strict module and its optical corrections, decisions made in relations rather than measurements, density as the designed-for case, meaning binding rather than appearance, judgement where a formula would lie, the character not being configurable, and the accessibility target as a floor rather than a trade. A principle decides the call the rules do not reach, and a rule that follows from one names it in `Serves:`.
- Two are marked open in the file: whether `PRN-07` is a principle at all or a precedence rule belonging beside the target it protects in `foundations/accessibility.md`, and whether the set needs one about where attention is spent on a screen where everything competes for it.

### Changed — 2026-09-10 (principles leave the charter)

- **`docs/charter.md` no longer has a §Principles section.** The four entries it used to carry were rules of working, not principles of design, and had already moved — two into [`docs/RULES.md`](docs/RULES.md) as `RUL-07` and `RUL-11`, one into `foundations/naming.md`. The charter is prose about what the system is for; a rule written inside it could be neither cited nor checked as one, which is the whole reason the rule grammar exists. Its opening now points at `principles.md` beside the four guideline directories.
- **`PRN` addresses `docs/principles.md`**, not `charter.md` §Principles — `RULES.md` RUL-02, `tools/validate-rules.mjs`, `ARCHITECTURE.md` §1 and §6, `docs/README.md` and `tools/README.md` all say so. `principles.md` is a guideline file and carries the header every one of them carries; the charter is out of the validator's document set entirely, so the PRN rules have exactly one possible home.

### Added — 2026-09-09 (the guideline structure)

- **[`docs/RULES.md`](docs/RULES.md) fixes how a rule of this system is written** — sixteen rules covering the ID, the rule block, the three levels, precedence, lifecycle and the file header. A rule is now a level-3 heading beginning with an `AREA-TOPIC-NN` ID, a statement opening with **MUST**, **SHOULD** or **MAY**, and a `Why:`. The point is the handle: a contract, a skill or a test can cite `FND-COLOR-01` and the citation survives the sentence being rewritten, which a quotation does not.
- **Three new guideline directories, created complete and empty**: [`docs/behavior/`](docs/behavior/README.md) (18 files — the laws components inherit), [`docs/patterns/`](docs/patterns/README.md) (15 — one decided answer per recurring task) and [`docs/content/`](docs/content/README.md) (8 — the words), plus nine more foundations: tokens, layout, adaptivity, density, elevation, motion, theming, localization, charts. Every one carries a scope line and the status *Yet to fill*, and nothing else. A rule with no file to live in gets written in whichever document its author had open, and restated by the next person who does not find it; an empty file with a scope line is a place, and *Yet to fill* is a true statement about the system where silence is not.
- **`npm run validate:rules`** ([`tools/validate-rules.mjs`](tools/validate-rules.mjs)), inside `npm test`. Fails on an ID that does not follow its file, one ID on two rules, a block with no level or no reasoning, a cited ID no rule carries, a missing or out-of-vocabulary file header, and a directory index disagreeing with its files. Reports — not fails — the per-directory counts, a *Confirmed* file carrying no rule, and a rule naming no check. Fixtures for the four failure modes are in [`tools/tests/rules/`](tools/tests/rules/README.md).
- Work order: SPEC 0013, migration step 1 of three.

### Changed — 2026-09-09 (the charter's character)

- **§Character is rewritten and moved above §Purpose** in [`docs/charter.md`](docs/charter.md). The list of intended qualities — classical, strict, structural, measured — gives way to what the character is *for*: Stylos stands on a strict module the way ancient architecture does, and makes corrections as small as the ones that kept a column looking straight. Data-heavy interfaces are the reason it matters, and those corrections are what let a dense screen read as a light one. **Stylos reduces friction through visual harmony.**
- **§"Two audiences, and they are not the same size" is removed.** SPEC 0010 §9 still owes a paragraph naming a coding agent reading `registry.json` as a third audience; the amendment there records that the section it was to be added to is gone, and leaves where it goes to the pull request that lands Part B.
- The charter's opening now points at all four guideline directories and at [`docs/RULES.md`](docs/RULES.md).

### Changed — 2026-09-09 (the guideline structure)

- **The eight written foundations now open with `Status:` and `Scope:`**, the header every guideline file carries. Their bodies were rewritten into rule blocks in the same release — see below.
- **`ARCHITECTURE.md` §1, §6 and §7, `CLAUDE.md`, `docs/README.md` and `PLAN.md` §6** name the four directories and the new check. The definition of done gains `npm run validate:rules`.

### Added — 2026-09-07 (the icon set)

- **Icons are a generated artifact in this repository** ([`assets/icons/`](assets/icons/README.md)). Taken from Material Symbols Rounded (Apache-2.0) at one fixed instance — `wght 500`, `FILL 1`, `GRAD 0`, `opsz 20` — written as SVG by `npm run icons:import` from an authored `manifest.yaml`, and committed. `tools/build-icons.mjs` instances the packaged variable font and reads each glyph outline; the stock `@material-symbols/svg-NNN` packages could not be used because they are drawn at `opsz 48` only, and optical size is a redrawing rather than a scale. The generated files carry geometry alone — the upstream `0 -960 960 960` box, `currentColor`, no size and no ARIA — because size is a token and the accessible name belongs on the control, never on the icon. `npm test` fails if the set and the manifest disagree.
- **The set is grown on demand, not stocked.** Five icons today, which are the ones the instance was chosen against; an icon enters when something needs it. Adding one is a line in the manifest and a re-run, so stocking ahead of demand buys nothing and leaves files nobody checked against a real use.
- Three devDependencies (`fontkit`, `wawoff2`, `material-symbols`) against `tools/README.md`'s dependency-free norm, recorded there as its only exception: none of them sits on a build path, and instancing a variable font is not something plain Node can do.

### Added — 2026-09-07 (the Tooltip component)

- **`Tooltip` is built** — a slab of text in five sizes, two neutral tones and two forms. The `string` form hugs its width, takes the single-line measure and centres; `text` wraps inside a width the consumer supplies, takes the looser wrapping measure and aligns to the start. No width, no minimum and no maximum are set, because the contract names none.
- **No behaviour, and that is the contract rather than a gap.** The entry's limitations say it outright: nothing here is interactive, nothing dismisses it, it has no state and no way to be pinned open — a tooltip that needs any of those is a Popover. Appearing on hover and on focus, staying while the reader moves onto it, and being tied to the control it describes are three `requires` findings, and all three belong to whoever places it, the same way Label's association and Icon's accessible name do.
- **No dependency was added.** [ADR 0002](docs/decisions/0002-frontend-stack.md) classes Tooltip among the pattern components Zag.js covers, and that classification is about what a product's tooltip needs rather than about this component; the contract holds nothing a state machine would drive, and the `0.2.0` gate requires props to map 1:1 onto `api`. `packages/ui` still ships with no runtime dependencies. **Where the hover-and-focus behaviour eventually lives is undecided** — it is not in this entry, and nothing yet says which one owns it.
- The radius, shadow, surface and border are not in the contract's `sizing_model`, so they were read from the Figma node's bound variables rather than chosen: `radius/small`, `shadow/elevation 2`, `background/base` with `border/secondary` for the base tone, `surface/bold/base/default` with `text/inverted` and no border for the inverted one. The border is drawn in both tones and only its colour changes, so the two are the same size on screen.
- Verified in the workshop against the contract's sizing table, size by size: 10/12/14/16/18 measures on 3/4/5/6/7 block padding and 7/8/10/12/14 inline, radius 4 at every step, and the wrapping form taking the text line-height family rather than the string one.

### Added — 2026-09-07 (the Icon component)

- **`Icon` is built** — the first entry of PLAN.md's second wave. The element is the `<svg>` itself, which is what the contract's `html` says, so the footprint is the element and there is no wrapper to size separately. Always `aria-hidden="true"` and `focusable="false"`: whether the mark needs a name is the parent's question and nothing in the component can answer it, so the one thing it refuses to let a call site re-decide is the thing 68 registry entries would otherwise each have to remember.
- **`name` takes a Material Symbols name**, decided by the owner in this session per `CLAUDE.md`. The contract's `api.name` moves from `variant` (twenty-nine title-case values) to `text`, amended in place and dated.
- **The entry's prose stops describing Figma's indirection as though it were the code contract.** `summary`, `purpose`, `use_when`, the second `do_not_use_when` and the first `figma_note` all carried the meaning-proxy framing — a mark "chosen by what it means rather than by how it is drawn", a drawing "replaced without any consumer changing", adding one being "a decision about the vocabulary". None of that describes what code does: a name is written, and adding a mark is a line in `assets/icons/manifest.yaml` and a re-run.
- **No default and no placeholder.** A name the build does not carry renders nothing. A default would mean a forgotten prop silently drawing a real mark, which is worse than drawing none: nothing is visibly wrong, a magnifier is invisibly wrong.
- **The set grows to the twenty-nine the Figma library already ships** as system components, read from node `2839:2469` — demand-backed rather than anticipated.
- **`tools/build-ui-icons.mjs`** projects the committed SVGs into `icons.ts` as data, so nothing parses markup at runtime and nothing needs `{@html}`. The shape it emits is the one a client's replacement set must satisfy, so the default set and a replacement are one type.

### Changed — 2026-09-07 (a text property's values are examples)

- **`values` on a `text` property now mean examples rather than a vocabulary**, documented in [the registry README](docs/components/registry/README.md) and read as such by the generators. The component page already rendered rows for any property carrying values; `build-ui-stories.mjs` now writes a story per example too, and a property with no `default` starts its *sample* from the first example — the sample's fallback, never the component's.
- **`tools/lib/preview.mjs` gains Icon as its second structural case**, beside Label. The generic branch renders a text property as element content, which for an `<svg>` means the name sits inside the tag and nothing is drawn; the Icon case emits the real `<path>` from the committed set.
- Without these, the one component whose whole point is the drawing documented itself with an empty box — on the component page and in Storybook both.

### Changed — 2026-09-07 (the paper record follows the components)

- `ARCHITECTURE.md` §5 said **five** entries of 114 are implemented; Icon had already made that false and Tooltip makes it seven. Corrected and dated.
- `PLAN.md` records that **Tooltip was built out of wave order**, ahead of the seven elements still open in wave 1 and the rest of wave 2, because the owner chose it. The wave table is a sequence rather than a gate.

### Fixed — 2026-09-07 (contract prose is Markdown, and Icon's names are underscored)

- **`chevron_right, check_circle, more_horiz` displayed as "chevronright, checkcircle, morehoriz"** on Storybook's docs page, with everything after them italicised. `build-ui-stories.mjs` assembles the contract's prose into one Markdown block, and a bare underscored identifier is read as emphasis — so the one component whose every value is underscored documented its values wrong. Icon's description is rewritten without example names in the prose; the examples live in `values`, which is not rendered as Markdown and shows them intact.
- The rule is recorded in [the registry README](docs/components/registry/README.md) rather than only fixed here, because the next contract naming an identifier in prose will hit the same thing.

### Fixed — 2026-09-07 (the footprint was not adjustable)

- The icon declared its footprint custom property **on its own rule**, where the element's own declaration beats the one it inherits — so a parent setting the property moved nothing, against the contract's `adjustable: true`. The token is now the `var()` fallback instead of a declaration, and a parent with a size run of its own sets `--stylos-icon-footprint` and the icon follows. Caught by measuring it in the workshop rather than by reading the rule.

### Added — 2026-09-07 (SPEC 0012 — the icon system)

- **SPEC 0012** specifies the icon set and the component that renders it. **It shrank twice while being written, both times by removing machinery**, and the spec is the result rather than the original: `<Icon name>` takes a Material Symbols name rather than a Stylos meaning slug, and there is no substitution layer at all.
- **What was removed, and why it was wrong to propose.** The first draft translated Figma's thirty system components into code as a runtime provider, a replaceable `IconSet` and a client-side set generator. Figma's indirection exists because a designer picks visually out of a connected library; a developer does not browse, they write the name of the mark they want, and if the set lacks it the fix is a line in the manifest — not a mechanism. Translating it would have bought replaceability nobody asked for and charged every component for it, each resolving its marks through a context instead of naming them.
- **The twenty-nine marks are recorded with their drawings**, read from Figma node `2839:2469` and mapped to Material Symbols names verified against the pinned package. The mapping was checked against the drawings rather than inferred from the words, which caught `File` being a paperclip (`attach_file`), `More` being horizontal (`more_horiz`), and `Expand More`/`Expand Less` not existing under those names in Symbols at all (`keyboard_arrow_down`/`keyboard_arrow_up`).
- **The whole set ships, and stays small on purpose.** Twenty-nine drawings inlined into `@stylos/ui`, about 32 KB, as data rather than markup (so nothing needs `{@html}`) and rather than a stylesheet (so a drawing is addressable by name). Shipping all of it is affordable only because a mark enters the manifest when something needs it; the two rules hold each other up.

### Added — 2026-09-07 (the icon set)

- **Icons are a generated artifact in this repository** ([`assets/icons/`](assets/icons/README.md)). Taken from Material Symbols Rounded (Apache-2.0) at one fixed instance — `wght 500`, `FILL 1`, `GRAD 0`, `opsz 20` — written as SVG by `npm run icons:import` from an authored `manifest.yaml`, and committed. `tools/build-icons.mjs` instances the packaged variable font and reads each glyph outline; the stock `@material-symbols/svg-NNN` packages could not be used because they are drawn at `opsz 48` only, and optical size is a redrawing rather than a scale. The generated files carry geometry alone — the upstream `0 -960 960 960` box, `currentColor`, no size and no ARIA — because size is a token and the accessible name belongs on the control, never on the icon. `npm test` fails if the set and the manifest disagree.
- **The set is grown on demand, not stocked.** Five icons today, which are the ones the instance was chosen against; an icon enters when something needs it. Adding one is a line in the manifest and a re-run, so stocking ahead of demand buys nothing and leaves files nobody checked against a real use.
- Three devDependencies (`fontkit`, `wawoff2`, `material-symbols`) against `tools/README.md`'s dependency-free norm, recorded there as its only exception: none of them sits on a build path, and instancing a variable font is not something plain Node can do.

### Added — 2026-09-07 (the Icon component)

- **`Icon` is built** — the first entry of PLAN.md's second wave. The element is the `<svg>` itself, which is what the contract's `html` says, so the footprint is the element and there is no wrapper to size separately. Always `aria-hidden="true"` and `focusable="false"`: whether the mark needs a name is the parent's question and nothing in the component can answer it, so the one thing it refuses to let a call site re-decide is the thing 68 registry entries would otherwise each have to remember.
- **`name` takes a Material Symbols name**, decided by the owner in this session per `CLAUDE.md`. One door over the whole library beat a Stylos vocabulary covering twenty-nine of 3,905. The contract's `api.name` moves from `variant` (twenty-nine title-case values) to `text`, amended in place and dated; SPEC 0012 carries the same amendment, including what it costs — the contract's "not entitled to the shape behind it" is spent, because the consumer now names a drawing.
- **No default and no placeholder.** A name the build does not carry renders nothing. A default would mean a forgotten prop silently drawing a real mark, which is worse than drawing none: nothing is visibly wrong, a magnifier is invisibly wrong.
- **The set grows to the twenty-nine the Figma library already ships** as system components, read from node `2839:2469` — demand-backed rather than anticipated.
- **`tools/build-ui-icons.mjs`** projects the committed SVGs into `icons.ts` as data, so nothing parses markup at runtime and nothing needs `{@html}`. The shape it emits is the one a client's replacement set must satisfy, so the default set and a replacement are one type.

### Fixed — 2026-09-07 (the footprint was not adjustable)

- The icon declared its footprint custom property **on its own rule**, where the element's own declaration beats the one it inherits — so a parent setting the property moved nothing, against the contract's `adjustable: true`. The token is now the `var()` fallback instead of a declaration, and a parent with a size run of its own sets `--stylos-icon-footprint` and the icon follows. Caught by measuring it in the workshop rather than by reading the rule.

### Added — 2026-09-07 (SPEC 0012 — the icon system)

- **SPEC 0012** specifies how icons reach a consuming project and how a consumer replaces them. It reads the Figma model as the design rather than as a Figma detail: the thirty system components are a **meaning layer**, and their two jobs — one replacement reaching every component, and the whole published library staying available — are the requirements the code has to meet.
- **The twenty-nine meanings are recorded with their drawings**, read from Figma node `2839:2469` and mapped to Material Symbols names verified against the pinned package. The mapping was checked against the drawings rather than inferred from the words, which is what caught `File` being a paperclip (`attach_file`), `More` being horizontal (`more_horiz`), and `Expand More`/`Expand Less` not existing under those names in Symbols at all (`keyboard_arrow_down`/`keyboard_arrow_up`).
- **The full library stays reachable, and the instance does not open.** Drawings ship as data rather than as a stylesheet, because a stylesheet cannot be tree-shaken and the full set is ~4.8 MB: `@stylos/ui` inlines the 29 defaults (~32 KB, no dependency on the full package), `@stylos/icons` carries all 3,905 with an `index.json` that is the agent's list. A client replaces the set through a `<StylosIcons>` provider taking a partial set, and generates their own with a converter that needs no font — so `fontkit`, `wawoff2` and `material-symbols` never leave this repository.
- **The placeholder does not cross into code**: an icon that was not chosen is not written, and an unresolved meaning renders nothing. `Success`, `Warning` and `Error` become filled in the swap, named in [`icons.md`](docs/foundations/icons.md) so the change is not read as a defect.

### Changed — 2026-09-07 (icons stop being interim)

- [`docs/foundations/icons.md`](docs/foundations/icons.md) no longer describes the icon source as a link to someone else's Figma library. It now records the decision, made by the owner in an implementation session per `CLAUDE.md`: **Material Symbols as the drawing source, SVG as the delivery form, one instance rather than live axes.** The reasoning for refusing an icon font is written down as the failure class it is — font blocked, fonts overridden by the reader, page machine-translated — rather than as the screen-reader argument, which both forms answer with the same two lines. The accessibility contract (`aria-hidden` on the mark, the name on the control) is stated once for every icon regardless of what renders it. The superseded Material Icons section is kept, marked, with the one thing it got right: this is still a placeholder for a native Stylos set, not a claim that Material matches the system's character.
- **A consequence recorded rather than discovered later:** shipping `FILL 1` only spends the FILL axis, which in Material Symbols is the unselected → selected pair. Components that want to show selection cannot reach for a filled/unfilled pairing from this set.
- The Figma libraries still point at Default Kit / Material Icons, so a component's Figma face and its code face are currently different drawings. Named as open in `icons.md`, cheapest to fix before the Button family fills its icon slots.


### Changed — 2026-09-06 (ARCHITECTURE.md stops denying the package)

- `ARCHITECTURE.md` §1 still carried `Code library — does not exist` while five components of `@stylos/ui` sat in `packages/ui/src/`. The row now names the package as the second implementation of the contracts, authored per SPEC 0009 and validated by `npm run ui:check`; §5's "nothing is validated by a real build" is narrowed, dated, to the coverage that actually remains — the tokens and the implemented contracts are exercised, the other 109 entries are not.

### Added — 2026-09-06 (the website — SPEC 0011)

- **The site is publishable** (SPEC 0011). The placeholder front page is replaced by a real one that opens the way the Figma files do — on a **cover**: the brand surface, the wordmark at full size (the only logo on the page — the header's brand slot is off there), the capital standing on the panel's bottom edge, the derived version pill. Below it: the charter's character in four cards, a quick start, the state-of-the-system charts with a derived in-code count, and the resources — GitHub, the Stylos Figma libraries read from `figma/README.md`, the workshop, the package. Everything the page claims about what exists is **derived at build time** (`tools/lib/site.mjs`): `npm install` is *Planned* exactly while `packages/ui/package.json` is `private`, the agent artifacts are *Planned* while SPEC 0010's row is Open, the Storybook link appears exactly when the workshop is in the tree. Components themselves stay off the front page — their home is each component's own page: where a component is implemented, its page opens on a live render at the contract's defaults and every value row and example renders real DOM-contract markup from the shipped CSS (SPEC 0003's placeholder slots, filled at last); everything unimplemented keeps its placeholders, under SPEC 0011 §5's rule that a sample is real or it is absent.
- **One chrome for every page** (`tools/lib/chrome.mjs`) — a shared script-free header and footer on the front page, the registry view and all 114 component pages, every link relative, external links (Figma, GitHub) allowlisted by exact origin in the tests. The type scale gains a `display` step for the hero, resolved from `tokens/` like the other seven.
- **The workshop is published** — `npm run build:publish` builds Storybook and copies it into the tree at `build/storybook/`; `npm run build` alone still produces the site without it, links consistently absent. Deploying the tree (Netlify, `stylos.arturtrifonov.com`) stays the owner's manual act.

### Changed — 2026-09-06 (the paper record follows the decision)

- `ARCHITECTURE.md` §1/§2/§4, `PLAN.md` §8, SPEC 0010 §8 and the charter's scope are amended in place, dated: the published documentation surface moves from *does not exist* to *derived, uploaded by hand* — the decision was the owner's, made explicitly in the implementation session per `CLAUDE.md`.

### Added — 2026-09-06 (Label — the first component with rules between its properties)

- **`Label`** — a semantic `<label>`: the name as its bare text, the required marker as a `span[aria-hidden]` beside it (presentational — the requiredness lives on the control), the supporting line as the span without it; the entry's `html` now records that shape. The rules split by who decides: the wrapper renders the line when `validation` is not `off` — a label with validation is a label with a message, so the boolean has nothing left to decide there — while the CSS owns how things draw, so `state=disabled` hides the marker and takes every run to the disabled role *for hand-written HTML too*, with disabled beating validation by rule order, which is the contract's "the two do not combine". Two type runs stepping at different rates, gaps and measures from the entry's table verbatim.

### Added — 2026-09-06 (the workshop documents from the registry)

- **Autodocs, fed by the contract** — the story generator now writes each component's docs page from its registry entry: summary, purpose, use-when and do-not-use-when (with *Instead*), limitations and the contract's path, plus a per-story description wherever a variant value carries a note, a rationale or an a11y finding. Nothing is authored in the workshop and nothing is restated — the entry is the documentation. `@storybook/addon-docs` joins the workshop to render the pages.

### Added — 2026-09-06 (Loader — the first animated component)

- **`Loader`** — the fourth component of `@stylos/ui`, and the first whose animation is the component. The contract turned out to have imported a drawn state as API: `angle` exists in Figma so the prototype can step the rotation, and no consumer sets an angle on a thing that must never stand still — it is now a `figma_notes` entry under the registry's drawn-state exception, and the contract has **no properties**. The generators learned the case (`LoaderProps = Record<string, never>`, one story). The DOM stays one empty span: the arc is the Figma mark's geometry as an SVG mask in the CSS (ring of thickness 2 in a 20-box, 270°, round caps), painted `text/primary` — the one colour the contract fixes — at 5/6 of the element *by percentage*, so `width`/`height` in consumer CSS is the whole sizing story: the token is the default, nothing is mandatory, and the mark follows any resize. The open timing question is decided in the implementation: one turn per second, linear, because easing on a loop reads as a stutter. Under `prefers-reduced-motion` the rotation is replaced — not stopped — by a slow opacity pulse, the entry's "stop or be replaced" obligation; announcing the wait stays the consumer's.

### Changed — 2026-09-06 (weight roles say what they mean: base / emphasis / strong)

- **`weight/normal`/`semibold`/`bold` → `weight/base`/`emphasis`/`strong`** (400/450/600) — the old words were typeface-weight vocabulary and two of them lied in it: CSS `bold` means 700 (ours is 600), the industry's `semibold` means 600 (ours is 450). The role is a level of accent; `emphasis`/`strong` carry the ordering HTML authors know from `em`/`strong`. Renamed in Figma, withdrawn and re-imported through the ritual, cascaded through `badge.css`, the Badge contract and `typography.md` — which also stops claiming bold is 700; 600 is the decision. The text styles were regrouped in Figma to match (`text/base|emphasis/*`, `label/base|emphasis/*` — labels' pair is case, not weight) and the record and `text.css` follow. All 32 styles now resolve: the `family/string`/Manrope binding and the drifted paragraph spacing are fixed at the source, so `text.css` no longer skips anything.

### Added — 2026-09-06 (the text styles are recorded, and shipped as CSS)

- **`figma/text-styles.yaml`** — the record of the 32 Figma text styles, which Variables exports cannot carry: `tools/import-styles.mjs` takes a Plugin API read of the Styles file and writes aliases into `tokens/`, never raw values; each alias is cross-checked against the value the style actually renders, and a binding that does not resolve is recorded under `unresolved` rather than dropped or invented. Elevation needed no record of its own — the live effect styles were verified layer-by-layer against `foundations/effects.md`'s composition rule, and the rule is the record; `focus/*` is out of scope by decision.
- **`@stylos/ui/text.css`** — one class per recorded style (`.stylos-heading-h2`, `.stylos-text-normal-medium`, …), every declaration a `var()` into `tokens.css`, written by `tools/build-text-css.mjs` in `ui:generate`. Uppercase labels become `text-transform`; the headings' 110 width axis becomes `font-stretch: 110%`; paragraph spacing, which has no non-opinionated CSS analog, rides along as `--stylos-paragraph-spacing` for the consumer to apply. A style with an unresolved binding is skipped loudly in the file header, not projected with a dangling `var()`.
- **`assets/avatars/`** — the 25 avatar paint styles are image fills, not values; exported once at 256×256 JPEG (~1.5 MB total, from ~50 MB of originals). They enter the package when the Avatar component slice needs them.

### Added — 2026-09-06 (the Indicator family — two components, as the registry split them)

- **`IndicatorStatus` and `IndicatorSpecial`** — the second and third components of `@stylos/ui`, built to their registry entries on the pattern Badge proved: authored CSS keyed on data attributes, a thin Svelte wrapper, generated `props.ts` and stories. Two components, not one: the registry split the old Indicator deliberately — semantic colour that judges (`text/*`) against categorical colour that identifies (`text/special/*`) — and one code component would re-merge the vocabularies into a 30-value tone prop where a category compiles in a status seat. The element is the footprint and the dot is a `::before` that keeps its own dimension when a layout resizes the footprint — the entry's sizing model, decoupled runs and all. Static primitives on slice 1's proven chain; slice 2 (Checkbox Input, first interactive) is still next.

### Added — 2026-09-06 (the package supplies its fonts)

- **The font export** — `@stylos/ui/fonts.css` plus the woff2 subsets under `dist/assets/fonts/`, written by `tools/build-ui-fonts.mjs` in `ui:generate`. `tokens.css` names Georama and JetBrains Mono; until now nothing in the package supplied them, and every consumer — the workshop first — silently fell back to the system stack. The faces are rendered by the same `fontFacesCss` (`tools/lib/theme.mjs`) the registry-viewer pages use, from the same committed files under `assets/fonts/` — copied at build, never fetched, so a font update is a deliberate commit with a diff. SPEC 0010 §2.1 is amended in place; the workshop now imports the export it tests.

### Changed — 2026-09-06 (Badge's default size is medium)

- **`size` defaults to `medium`, not `extra large`** — in the registry entry, the wrapper and everything generated from them. `extra large` was the import's accident, not a decision; `medium` is the middle of the ramp and the size a badge dropped into running text should take.

### Added — 2026-09-06 (the code surface of the distribution — SPEC 0010 Part A)

SPEC 0010 specifies everything `@stylos/ui` hands to a consumer, split in two: Part A, the code surface, lands now; Part B — `registry.json`, the consumer skill, the design-system bundle, the exported lint config — is Stage 6 work toward `0.3.0`. `PLAN.md` is rewritten around the sharpened `0.3.0` gate: the code half of the proof screen is built **by an agent from the published artifacts alone**, without access to this repository.

- **The exports map** — `packages/ui/package.json` declares the full target surface of SPEC 0010 §2.1: `./tokens.json`, `./css`, `./css/*.css`, `./registry.json`, `./registry/*.json`, `./stylelint` and `./skill` join `.` and `./tokens.css`. The `dist/` paths are generated; the Part B paths resolve when Part B lands.
- **The CSS export, per component and in aggregate** — `tools/build-ui-css.mjs` copies each built component's authored CSS to `packages/ui/dist/css/<name>.css` unchanged and concatenates them, in registry order, into `dist/css/stylos.css`. Neither file contains `tokens.css` — a consumer links tokens separately, because that is the file a client theme overrides. Runs in `ui:generate`, so every package build carries it.
- **The DOM contract is public** (SPEC 0010 §2.3) — entry `id` → class `stylos-<slug>`, `api` variant/boolean → `data-<kebab-name>` verbatim, text/slot → element content. It is what `Badge.svelte` already writes; stating it makes hand-written HTML and the Svelte wrapper's output the same string.

### Added — 2026-09-06 (`@stylos/ui` exists — the first vertical slice)

Built to SPEC 0009. The repository is now an npm workspace: `packages/ui` is the Svelte 5 component package, `apps/workshop` is its Storybook.

- **Badge is the first built component** — authored `badge.css` (every value a `var(--stylos-…)`) and `Badge.svelte`; every documented variant renders in the workshop from `tokens.css` alone.
- **Props types and stories are generated from the registry, never authored** — `tools/build-ui-types.mjs` writes `props.ts` per component from its entry's `api` (variant values as a string union, so props ↔ `api` is checked by the compiler); `tools/build-ui-stories.mjs` writes one story per component with a case per documented variant value.
- **Stylelint holds the token boundary** — `color-no-hex`, `unit-disallowed-list: px` and declaration-strict-value on colour, spacing and size, over `packages/ui/src/**` including `.svelte`.
- **`npm run validate:registry` reports drawing-only state in `api`** — `state` carrying `hover`/`active`/`focus`, or an `is focused` property, belongs in `figma_notes`; `read only` joins `state` in [`naming.md`](docs/foundations/naming.md) §4. Per SPEC 0009 §5 the entries are corrected per component, as each contract is opened for implementation.
- **CI runs the package** — lint, `svelte-check`, the package build and the workshop build, after the four checks.

### Added — 2026-09-06 (the development and release flow exists)

Built to SPEC 0008. On 2026-09-05 an agent's command fast-forward-merged a branch into `master` because there was nothing to refuse it; this is the flow that refuses it. **No component, token or contract value changed.**

- **`master` is the release line, reached only by pull request** — normative in [`ARCHITECTURE.md`](ARCHITECTURE.md) §7. Work branches from `master`, goes up with `gh pr create`, and lands by squash-merge on GitHub; a release is a decision cut by the ritual in the spec, not a side effect of a merge. `.githooks/` refuses a commit on `master` and a push to it without `STYLOS_RELEASE=1` (enabled per clone by `git config core.hooksPath .githooks`); the shared `.claude/settings.json` denies `git merge`, `git tag` and force-push in agent sessions; `CLAUDE.md` states the rules an agent follows.
- **CI on every pull request** — `.github/workflows/ci.yml` runs the four checks (`npm test`, `validate:registry`, `validate:skills`, `tokens:check`) and proves the two generators (`tokens:css`, `build`) on Node 22.
- **`@stylos/ui` moves to lockstep versioning** — `ARCHITECTURE.md` §9 amended: the package shares the system's number until `1.0`, when a separate schedule returns as an option.
- **The definition of done is the pull-request template** — the four checks, documents corrected in the same PR, an `[Unreleased]` line when the change earns one, generated output never hand-edited.

### Added — 2026-09-06 (the accessibility target and browser baseline are decided)

- **[`accessibility.md`](docs/foundations/accessibility.md) — WCAG 2.2 Level AA, WAI-ARIA 1.2 with APG patterns, and Baseline Widely available as the browser floor.** A rule in `foundations/`, not a decision record, per the bar `docs/decisions/` sets. The target ratifies what the registry already does — every criterion citation reads WCAG 2.2 and every cited criterion is A or AA — so no existing finding is re-judged; what changes is that `warning` now names the bar it fails against. The browser floor is Baseline rather than an authored version list because Baseline is checkable mechanically and maintained by someone else, with per-case named exceptions working the way raw values do in Figma. An assistive-technology matrix is deferred, in as many words, until Stage 5's tests give it a reader. [`PLAN.md`](PLAN.md) Stage 4 and Stage 5 now point at the document instead of carrying the open question.

### Added — 2026-09-06 (the frontend stack is decided)

- **Decision record 0002 — Svelte 5, TypeScript, Zag.js for behaviour.** The first record since the purge of 2026-08-23, and kept because the choice now clears the bar `docs/decisions/` sets: Stage 5's package work is starting, every component will be written against this stack, and reversing it later rewrites the package rather than adjusting it. Melt UI stops being named as the leading candidate anywhere — the argument for Zag's state machines over a Svelte-bound builder library is made once, in the record. [`PLAN.md`](PLAN.md) Stage 5 and [`naming.md`](docs/foundations/naming.md) now point at it instead of carrying a provisional answer.

### Added — 2026-09-06 (the record renders as CSS)

Built to SPEC 0007, and the first half of [`PLAN.md`](PLAN.md) Stage 5. `tokens/` has been the canonical record since Stage 1 and nothing outside this repository could read it; this is what makes it consumable without transcribing a value.

- **`npm run tokens:css` writes 957 custom properties.** `tools/build-css.mjs` reads `tokens/*.yaml` and nothing else — no network, no Figma access — and writes `packages/ui/dist/tokens.css` with a `tokens.json` manifest beside it. Neither is committed (`packages/*/dist/`), because both are cheap to rebuild and a generated file in git is a second record. It refuses to run on a set that does not pass `npm run tokens:check`.
- **A projection, not a second record.** No value is improved on the way through: `radius/round` is emitted as `1000px` because that is what the token says, and a generator that rounded it to `9999px` would be the second source of truth this whole pipeline exists to avoid.
- **One name rule, three substitutions, applied to the whole string** — lowercase, `/` → `-`, space → `-`, and nothing else touched. Two canonical names that slugify to the same string fail the build, named on both sides; the generator does not disambiguate and does not rename. The rule is not reversible — `-` stands for both `/` and a space — which is what `tokens.json` is for: the generator that produced the name records where it came from.
- **The slot layer is synthesised, because Figma has no slot layer.** Figma binds roles straight to palette steps; the five slots exist in [`color.md`](docs/foundations/color.md) as a fact about that binding rather than as variables. The build makes the indirection real — 65 properties per mode, all thirteen steps of each slot whether a role uses them or not — so a client rebrand is five bindings rather than 110 overrides, with the generator writing the other 130 lines.
- **The five bindings are authored in the generator rather than derived, and that is the point.** Derived from the data they would agree with it by construction and check nothing. Stated, `color.md`'s central claim — 66 slot-bound roles drawing on exactly five hue groups — becomes a build failure the moment a role is rebound in Figma to a hue outside its slot.
- **The palette is flat and unscoped; the semantic layer is emitted twice, complete both times.** All 110 roles in the light scope and all 110 in the dark, including the ones whose value does not change — if the dark scope redeclared only the differences, a client override in light would inherit into dark. One global switch, in three states, with an explicit `data-theme` beating the system preference in both directions.
- **`draws_from` in [`tokens/_naming.yaml`](tokens/README.md) got its first reader.** Declared and unread since the pipeline was built, it was still holding two collection names that had not existed since `space` became `dimension`.

### Changed — 2026-09-06 (the repository stops asserting things that are not true)

`0.1.0` was tagged and the CSS build landed while a dozen documents went on describing the state before both. Stage 0's standing gate is that nothing in the repository is known to be false; this restores it. **No component, token or contract value changed.**

- **`ARCHITECTURE.md` describes the CSS build instead of promising it.** §2.1 said the conversion and the package were "both planned but unbuilt" and called the command `tokens:build`, which is a name nothing has ever answered to; §4 listed CSS token output under *What does not exist*. The §2.1 diagram drew `──✗──▶ CSS` and cited an `_aliases.yaml` that is not in `tokens/`. §3 gained rows for `tokens/_history.yaml`, `figma/library.yaml` and `packages/ui/dist/`, all generated and only the first two committed. The `~71 KB` skill build is 86 KB, and the number is gone rather than corrected — it was wrong within a fortnight and would be again.
- **A break §5 records as closed stopped being listed as open.** §2.3 still called skill installation "manual and unversioned" while §5 had recorded the unversioned half closed on 2026-08-24. Installation is still manual, and now that is all it says.
- **Three counts and two lists that the registry contradicts.** `registry/README.md` said every entry says `draft`; thirty-nine say `ready`. It said a component had been split three times — Checkbox, Radio, Indicator — where six have: Toggle, Tag and Button Icon followed. `docs/components/README.md` used `Icon Button` and `Table / TD Text` as examples of the path rule, and neither id exists — every entry has been flat since 2026-09-02 — and it called Button's family *base, hollow, ghost*, which is `Button Base`, `Button Outline`, `Button Ghost`.
- **Two pointers into a stage that no longer exists.** `color.md` and `ARCHITECTURE.md` §2.2 both sent the reader to `PLAN.md` Stage 3 for the CSS build; Stage 3 was folded into Stage 5, where the build's output finally has a reader.
- **`docs/research/README.md` named a pending investigation that is closed**, `PLAN.md` §8 called the interim icon source Material Symbols where every other statement in the repository says Material Icons and says explicitly that it is not Symbols, and `tokens/README.md` said the `_` prefix marks the authored files while sitting directly above a table listing `_history.yaml` as generated. The prefix marks what the pipeline treats specially.
- **`0001-figma-connection-model`'s amendment banner now covers everything the body outlives.** The record is left as it was written — correcting an ADR's body rewrites the understanding along with the fact — and the banner names the third library file (*Stylos / GUI components*, not "GUI Helpers"), the phase numbers no stage maps onto, and every place the deleted `figma/variables/exports/` still appears.
- **A paragraph inside `[0.1.0]` still described the work as unfinished** — `status` staying `draft`, `[Unreleased]` unrolled, no tag cut — which was true when it was written and false by the time the section shipped. Its one surviving claim, the untested variant-property rename, is stated as what it is.
- **SPEC 0006 is Built.** Its own header and its row in `docs/specs/README.md` both still read Open, with the tag cut and the library published.
- **`docs/foundations/README.md`'s state column agreed with none of the files it indexes.** It held four foundations open — color's theme contract, which spacing steps stay, sizing's Element/Object scale, effects' shadow scale — where each file's own header reads `Status: Confirmed`. Confirmed by Artur, 2026-09-06: the files are current and the table was stale. It now says what each file says, and says in as many words that confirmed means the structure and the rules are settled rather than that nothing is left — `color.md` and `effects.md` keep their *Open* sections, which are questions inside a settled model.

### Fixed — 2026-09-06 (three contract fields the loader never saw)

`html`, `figma_notes` and `motion` were absent from `KNOWN_FIELDS` in `tools/lib/registry.mjs`, so they fell into `extra`, the validator never checked them and the page never rendered them. The field meant to be the agent's constraint surface did not reach the reader: `badge.html` showed no "no semantic html", and none of Dropdown's six `figma_notes` appeared anywhere.

- **All three are known to the loader**, and they reach the page where each is read. `html` joins the identity facts in the **Record** block — the semantic sketch is the reason a component's `a11y` block can be short, so a page that hides it makes the silence look like an omission. `motion` and the Figma notes get sections of their own, the notes set quieter than the contract above them because nothing in them constrains an implementation.
- **The validator enforces the shapes `registry/README.md` defines.** `figma_notes` is a sequence of strings and nothing else. `motion` has exactly three keys — `drives`, `loop`, `intent` — and the closed set is the rule: durations, easing curves and per-step timings are how one implementation runs the idea, and a block that accepted them would turn whatever the Figma prototype happens to do into a specification. `drives` is an anchor into `api` the same way `controls` is, so a renamed property breaks loudly.
- **Two new reports, both judgements.** A `ready` entry with no `html` — `"no semantic html"` is a value and absence is not — and a `motion` block with no `intent`, which is the same gap a `sizing_model` without one has. Neither fires on the current set.
- SPEC 0003 carries the three fields in §3.1, §3.2 and §4.1, in the same change that added them.

## [0.1.0] — 2026-09-05

The first release, and the first thing in this project carrying a number. It fixes the contracts for the thirty-nine components a dense product screen needs, and the Figma library that implements them.

**What it is.** Thirty-nine registry entries carry a complete contract — what the component is for, where it must not be used and what to reach for instead, its public API property by property, its sizing model written in token names rather than numbers, its accessibility findings and the reason anything ships despite one. Each was checked against the live component on 2026-09-05, reads `status: ready` and `version: "0.1.0"`, and records the node it is implemented by.

**What it is not.** There is no code package: `@stylos/ui` and the CSS build arrive at `0.2.0`, and the screen that proves the whole chain at `0.3.0` ([`PLAN.md`](PLAN.md) §1). The other seventy-five registry entries carry an inventory record only — they are placed in [`PLAN.md`](PLAN.md) §9 and nothing here promises them. No public documentation surface, no native icon set, no mobile support, and no license: the repository is `UNLICENSED` and the library is private.

**What is promised.** Below `1.0`, very little, and deliberately ([`ARCHITECTURE.md`](ARCHITECTURE.md) §9): a breaking change may ship in a minor release, and the only undertaking is that these notes name it when it does. What the tag means is that the thirty-nine contracts describe the library as it stands, and that a change to one of them from here on is recorded rather than silent.

### Figma library

- **Thirty-nine components are covered.** The library holds more than that; the rest are in it because they are drawn, not because this release says anything about them.
- **Names lead from the registry.** The twenty-one ids that carried a slash group became compound names on 2026-09-02, and the library was renamed to match as each contract was written. `id` and the Figma name are equal for every component this release covers.
- **Descriptions are composed, never authored.** Each covered component's `descriptionMarkdown` is built from its entry's `summary`, `use_when` and `do_not_use_when` by `stylos-description-sync`. The twenty-nine icon marks share one line instead: they differ in nothing but the drawing, and what they need said is that they are swapped into a slot rather than placed.
- **The library states its own version.** `meta/version` in *Stylos / Styles* reads `0.1.0`. It is hidden from publishing — a version is not a token and does not belong in a consumer's variable list — so it is read from that file by its key ([`figma/README.md`](figma/README.md)).
- **Nothing here removes a component, a variant or a property.** What would, and what would not, break an instance is [`ARCHITECTURE.md`](ARCHITECTURE.md) §9.

Everything below, down to the next version heading, is the record of the work this release is made of, newest first. **The release body is this section down to the first dated heading** — above it is what `0.1.0` is, below it is how it came to be, which is worth keeping and not worth pasting into GitHub.

### Changed — 2026-09-05 (what a version means here, and the road cut into three)

Stage 4 closed on 2026-09-04 with all thirty-nine core contracts written, and nothing in the repository marked it. The one number the plan had reserved — `v0.1` — was defined as something four months away, so tagging under that definition would have made the repository assert four things that were not true. Written as SPEC 0006; this is what has landed of it.

- **One label was doing duty for two bars, and now there are three tags.** `PLAN.md` §1 defined `v0.1` as one dense screen built twice from Stylos alone; `PLAN.md` §9 and `ARCHITECTURE.md` §8 defined the milestone `0.1` as the thirty-nine-contract checklist. The seven requirements are not dropped, they are distributed: `0.1.0` fixes the contracts and publishes the library, `0.2.0` makes the system render, `0.3.0` is the old `v0.1` gate with its bar untouched. All three fall inside the `0.1` milestone — a release is a tag, a milestone is a decision about distribution, and §8 already said they are not the same thing. **The schedule moved by one row and no other**: publishing a library was never priced, and it is priced now rather than discovered.
- **`ARCHITECTURE.md` §9 is new and answers the versioning question without sending the reader anywhere.** One version line covers the contracts, the tokens and the Figma library, because a registry entry *is* that library's contract and holds its `figma.node_id` — versioning them apart would track a difference that must not be allowed to exist. Semver is read against the contract rather than the code. And it says in as many words that below `1.0` a major change may ship in a minor release and the only commitment is that the notes name it: a stability guarantee a solo project cannot honour is worth less than none, because it is believed once.
- **Figma compatibility is not version negotiation.** A consumer cannot pin or install an earlier version of a library — an update is to the latest publish or nothing — so §9 answers the only question there is: does this change break existing instances. Deleting a component, a used variant or a property does; so does moving a component to another file, which mints a new key and orphans every instance. Renaming does not, which is what makes the core renames free before the first publish.
- **`status: published` became `status: ready`.** Figma publishes a *file* — everything in it goes out at once, and there is no per-component publish state to mirror. `published` was a fact maintained by hand about something the tool does not have, and it would have gone stale the first time the file was published without it being updated. The vocabulary, the linter's staleness report and the component page all move with it.
- **The two columns of the index stopped sharing a word.** Putting the authored `status` in the table beside the derived readiness made both read `ready`, meaning two different things, with the column heading as the only thing separating them — and nobody reads a heading twice. The derived vocabulary is now `complete` · `in progress` · `not started` and its column is **Contract**, which is what it actually computes: STANDARD.md's first gate, *Complete enough to publish*, which names the prose fields and `figma.node_id` together. The `documented` column, one of its two inputs, is relabelled **Written** — calling an input by the name of the result is what made the pair unreadable. A row now says `Contract: complete · Status: ready`, or `Contract: complete · Status: draft`, and both are sentences.
- **The marker moved to the column that decides something.** The coloured dot was on the derived state and the authored one was plain text, which put the visual weight on the cheaper fact. In an index the first question is whether the component is ready, not whether its record is finished, so `Status` carries the dot and `Contract` reads as plain text beside it.
- **The one direction the two may disagree in is now checked.** `status: ready` asserts both gates of `STANDARD.md`, and the first of them is exactly what the contract state computes — so `ready` on an incomplete contract is the registry contradicting itself and `npm run validate:registry` fails it, naming which half is missing. The converse is not a finding: a complete contract on a `draft` component is the ordinary state of everything written up and not yet checked in Figma, which is most of the core set between a wave closing and the release pass reaching it.
- **`version` on a registry entry says something checkable, or it was decoration in thirty-nine files.** It is the release in which the entry's current API shipped — bumped when `api` changes, never for prose, findings, `last_verified` or appearance. Normalised from `"0.1"` to the full `"0.1.0"` across the set, so it reads against a git tag without interpretation and sorts. `npm run validate:registry` now fails a version that is not a release string, and one ahead of `package.json` — a contract cannot have shipped in a release that has not been cut.
- **The published library states its own version, in a variable rather than a frame.** A `Meta` collection in *Stylos / Styles* carries one `STRING`, `version`. A variable because an agent reads variables — the plugin API, the REST API and `get_variable_defs` all reach it — and a cover frame reaches none of them while being a second copy of a fact besides. `npm run tokens:import -- --collection Meta <file>` records what it said into `figma/library.yaml`, generated and never hand-edited, and `npm run tokens:check` fails when that disagrees with `package.json`. It goes to `figma/` rather than `tokens/` because a version is not a token.
- **The limit on that check is stated rather than papered over.** The export is manual and per-collection, so it answers what the library reported at the last export and nothing about right now. That is enough: the moment the number has to be right is the release, and the release is when the export is made. Before the collection exists the check warns rather than failing — there is nothing to disagree with yet, which is a gap to close, not a contradiction.
- **`CHANGELOG.md` is the only source of release notes.** The GitHub release body and the Figma publish description are copies of a section here. GitHub Milestones are declined for the same reason `ARCHITECTURE.md` §8 exists: the milestone list is already normative in `PLAN.md` §9 and parsed by `plan.mjs` on every build, and a second copy is the thing being prevented.

**Block B of the spec — the Figma pass over the thirty-nine — followed on 2026-09-05**: the integrity and naming runs, the core renames, the `documentationLinks` targets and the `Meta` collection itself. That is what turned `status` to `ready` across the set, rolled this section up, and made the tag cuttable. One thing it did not settle: **the variant-property rename behaviour is still untested where it matters.** `content` became `content slot` on Drawer and Modal with nothing visibly broken, but neither component had instances, so that is an absence of evidence rather than evidence, and it stays open until a rename lands on a component something actually uses (SPEC 0006 §12).

### Added — 2026-08-27 (readiness, so the registry reads at a glance)

`build/registry.html` is a table of 99 rows in which the two facts that say how far a component has been taken — `documented` and `linked` — sat at the far right as two words reading "yes" or "—". Reading which components are ready meant reading two columns and doing the AND in your head, row by row.

- **One derived word, second column, in colour.** `readiness()` in `tools/lib/registry.mjs` reads the two flags as `ready` · `in progress` · `not started`, and the view carries it as a sortable and filterable column beside the component name. Today it says 4 ready and 95 not started, which is the true picture.
- **Still derived, never authored** (SPEC 0002 §3.2). `derive()` keeps its shape and readiness is composed from it, so there is no third fact to keep in step and nothing to tick by hand.
- **Colour is the second cue, never the only one.** The cell carries the word; the tone and the dot only make the column scannable, and the two tones are the ones the generated component page already uses — green for done, amber for partway, muted for neither. No Stylos colour is hand-copied in, so the migration to generated custom properties is still the same swap.
- **The authored lifecycle is shown apart from it.** `status` — `draft` / `published` / `deprecated` — was a known field that the view dropped on the floor; it now sits in the detail panel beside level and role. A complete record of a draft component is a real state, and conflating it with readiness would have made the new column lie.

### Added — 2026-08-27 (the component page, and a validator that reads the contract)

Built to SPEC 0003. The contract became data on 2026-08-26; this is what reads it.

- **`npm run components:view`** writes `build/components/` — one self-contained HTML page per entry, plus an index. Same constraints as the registry viewer: everything inlined, nothing fetched at build time or at open time, output gitignored and rebuilt rather than committed, links between pages relative so the tree can be copied anywhere. Every row in `build/registry.html` now links to its page, legacy entries included.
- **The page renders what exists and invents nothing.** A section whose fields are absent is not a heading over a blank space; it is not there. An entry with no contract says so once and then shows the inventory record it does carry, which is the state of 93 of the 96 entries.
- **Token names are resolved at build time, not printed.** `sizing_model` carries addresses into `tokens/` — `box: "size/s-2_000"`, `line_height: "line height/string/0_750"` — and the page shows the value with the name beneath it. A table of bare names is unreadable and a table of bare numbers loses the scale: the reader has to see 16 · 20 · 24 · 28 · 32 *as a run* and see that it is `s-2_000` through `s-4_000`. Font size and line height sit on those same rows rather than in a typography section of their own, because they move with the box and are read against it. `tools/lib/sizing.mjs` holds the one copy of the field-to-collection map — `size/s-2_000` is a dimension, `size/0_750` is a font measure, and only the field name says which.
- **The preview slot is the one deliberately unfinished thing.** Every place a rendered sample belongs gets a placeholder at the dimensions `sizing_model` resolves to — the height being the taller of the box and the line box, which is why no height is recorded and why `Checkbox Text` is 18 tall at extra small where `Checkbox Label` is 16. Filling them means exporting from Figma, which is separate work; `previewSlot` is the only function that changes when it happens, and nothing structural moves.
- **`npm run validate:registry` now enforces the contract**, field by field, where the field is present: statuses, property kinds, accessibility statuses, sizing axes and line-height families inside their vocabularies; a default among its property's values; a `do_not_use_when` alternative that resolves; a variant count matching the product of the value counts; a controlled group adjacent to its boolean ([`naming.md`](docs/foundations/naming.md) §9); a sizing run matching the size property value for value; every dimension and type measure in that run written as a token name rather than a number, and resolving against `tokens/`; a value carrying a finding and no reason for shipping it. It reports what only a person can settle — a contract missing narrative, a property with no description, a sizing model with no intent, a `warning` naming no criterion, a published entry verified against Figma more than 90 days ago, a family of one.
- **Absence is never a failure.** Every contract check runs only where its field is present, so the 93 inventory-only entries pass without being pretended to be contracts. A test asserts it rather than a comment claiming it.
- **The Figma description is composed, not stored.** `composeFigmaDescription` builds the three lines from `summary`, the first `use_when` and the first `do_not_use_when`. Nothing writes it to Figma — the repository does not write to Figma at all — but whatever does will take the text from one place.
- `documented` changed meaning with the model. It was "a Markdown document exists at the mirrored path"; it is now "the entry carries a `summary`, a `purpose`, at least one `use_when` and a `description` on every property". Still derived, still nothing to tick by hand.

### Changed — 2026-08-26 (a component's contract is its registry entry)

The per-component Markdown document is withdrawn. `docs/components/_template.md`, `checkbox-input.md`, `checkbox-label.md` and `checkbox-text.md` are deleted, and the registry entry carries the whole contract — [`STANDARD.md`](docs/components/STANDARD.md), schema in [`registry/README.md`](docs/components/registry/README.md).

- **A template is an attempt to formalise prose, and prose only ever looks uniform.** Nothing checked that a section was present, that a value existed, that a named alternative still existed, or that a property list matched Figma. Every one of those is checkable once the contract is data, and none of them was checkable before.
- **Prose did not disappear — it moved into fields.** `purpose`, `use_when`, `do_not_use_when`, a `description` on every property, `rationale` on a value, `sizing_model.intent`, `limitations`. What disappeared is prose with nowhere to belong.
- **`sizing_model` holds token names, never numbers.** `box: 16` is a copy of a value that lives in `tokens/` and is wrong the first time the scale moves; `box: "size/s-2_000"` is an address, and everything downstream resolves it. There is no `height` field either — a height is equal to the box or derived from the box and the line box, and `intent` says which. Typography joined the same rows for the same reason: size, gap, font size and line height change together.
- **Accessibility stopped being a section.** A finding attaches to the thing it is about: `size = extra small` is 16 tall, so the finding sits on that value; focus is unmodelled, so the finding sits on `state`; a component with no name of its own carries a `requires` on itself. A value that fails a criterion and ships must say why — the file records the decision, not just the defect.
- **`instead` is an anchor, not a phrase.** A `do_not_use_when` that names an alternative names a component that exists, and the validator fails otherwise. A renamed alternative breaks loudly rather than leaving a sentence pointing at nothing.
- **The Figma description gets no field.** It has paragraph breaks, which this YAML subset cannot express, and a second copy of text that already exists in three fields is a second copy that drifts. It is composed at build time from those three.
- Three contracts were written this way — `Checkbox Input`, `Checkbox Label`, `Checkbox Text` — replacing `checkbox.yaml`, whose `id: "Checkbox"` matches no component in Figma. That file still exists and thirteen entries still name `"Checkbox"` as a child; splitting those references is a judgement about allowed composition and is left open.

### Changed — 2026-08-24 (a loaded skill names its own version)

- `skills/README.md` and `PLAN.md` Stage 0 gave two different answers to the same question. The plan said the version belongs in `description`; the README said a loaded skill is identified "by comparing the text, not by trusting a number". Comparison is not a workable answer — it means diffing seventy kilobytes by hand at the moment you want a one-word answer.
- Settled on the description, with one condition: **the version is appended by `tools/build-skills.mjs` from each source's `metadata.version`, never typed in.** A hand-written version is a claim about a file that becomes false the moment the file changes without it — which is precisely when the question is asked. Three versions were bumped in this repository today with no build between them.
- The two questions are also separated: the description answers *which* build is loaded in Figma; `npm run validate:skills` answers whether `dist/` matches the sources at all.

### Changed — 2026-08-24 (`stylos-reference-reconstruction` v0.2)

The rules in this skill were already right. What failed was that its central step produced nothing anyone could see.

- **The semantic mapping is now required, printed, and concrete.** It was described as an internal structure to use "when useful" — optional, and invisible, so skipping it left no trace. The report then listed what was mapped *after* the build, which means it could be written from whatever was produced rather than from a plan that drove it. Rows now name real assets and real property values, and a row with an empty asset column is not a mapping — that role goes to the gap list instead of becoming an improvised shape.
- **The mapping is what gets delegated.** The Figma Agent hands the actual construction to an executor that never sees the skill: it cannot learn that a component exposes `has checkbox` unless the instruction says so, and given a goal rather than a mapping it will build the shape out of primitives. Everything in the skill is invisible downstream, so a rule only the planner has read cannot constrain a build the planner does not perform. Printing the mapping is not an approval gate — it prints and proceeds.
- **Verification counts before it judges.** Thirteen "confirm that…" items were all internal opinions. The report now opens with instances placed, instances detached, layers drawn from primitives, and the components used by name. Those can be checked without opening the file; "preserved the hierarchy" cannot.
- **The report reports departures from the mapping, not the mapping again.** It was printed before the build, so repeating it doubles the output and hides the one thing worth reading — where the build diverged from the plan.
- `Primary type` in the mapping example is `tone=primary`; buttons carry `tone`.

### Added — 2026-08-24 (component descriptions)

- **A component's Figma description is written when its document is written** ([`STANDARD.md`](docs/components/STANDARD.md), [`PLAN.md`](PLAN.md) Stage 4). Three lines: what it is for by role, what it is not for and which neighbour is, and where it normally lives if it is used inside another component — points 2 and 3 of the standard, compressed to what Figma carries.
- Besides the name, the description is the only thing shown in the Assets panel, in Dev Mode, and to an agent searching the library. That last part is a **hypothesis, not a measured result**: whether richer descriptions improve how `reference-reconstruction` finds roles is untested, and how the orchestrator reads the library is not documented anywhere we can see. The description earns its place for a designer browsing the panel regardless, which is why it is recorded as a deliverable rather than as a fix.

### Changed — 2026-08-24 (`stylos-component-integrity-check` v0.3)

Only what had fallen behind. The skill's substance is sound and is left alone — it already marks its own summaries as examples rather than a closed vocabulary, carries twelve rules against inventing findings, refuses to fabricate an allowlist, and reports the sizing exceptions as information rather than faults. That is the discipline `naming-cleanup` had to be taught this week.

- **Dead variable names in the report examples.** `Text Size / 1_125` → `font/size/1_125`; `Size / 1_500` → `size/s-3_000`. Neither path exists any more. The skill reads bindings rather than making them, so nothing failed — but an agent takes the shape of a report from its examples, and a plausible name in a retired scheme reads as a real finding. Nothing in the repository refers to the old scheme now.
- **`/` no longer appears as a path separator in reports.** Component names now use a slash for Assets-panel grouping ([`naming.md`](docs/foundations/naming.md) §2), so a report that also used it for hierarchy made the two indistinguishable. Every level is separated by `›`, and a variant is written as Figma names it — `size=medium, state=hover` rather than `Button / medium`.
- Example component names follow the current library — `Button Basic`, not `Button`.

**Left as it is, deliberately.** Two findings from the review are not defects at this stage:

- The report says what it found but not what it covered, so `No problems found` cannot be weighed against how much was inspected.
- `Info` findings repeat on every run: a legitimate unbound icon-container width is re-announced forever, because a declared exception has nowhere to live that the skill can read.

Both resolve the same way and neither needs the skill changed: once a component is documented, its exceptions are recorded there and the audit's list is reconciled against them once, in Stage 4. The skill is also intended to ship with the system for people checking components of their own, where there is no registry to read at all.

### Changed — 2026-08-24 (`stylos-naming-cleanup` v0.9 — the vocabulary stops judging)

Running v0.8 on Indicator produced one rename and a page of architectural questions. Two mistakes, both introduced in v0.8 and both mine.

- **The tone vocabulary was wrong.** It listed the five semantic slots plus `inverted` and called everything else a defect. [`color.md`](docs/foundations/color.md) describes two kinds of colour role — 66 slot-bound and 44 hue-bound `*/special/*` for categorical colour — and the vocabulary was written from the first half only. Indicator is a coloured dot: exposing the whole palette on `tone` is exactly what it is for. `neutral` was also declared "another word for `base`", which is false — it is a palette hue group of its own, and `surface/special/neutral` exists. `secondary` and `tertiary` are real too: `text/secondary`, `background/tertiary`.
- **The skill should not have been checking values at all.** Whether `secondary` belongs on a component's `tone` is a design decision made when the component was designed, not a naming defect. A naming tool that walks every value asking which are permitted turns a rename into an architecture review, which is what it did.

The rule now: **mappings are applied, lists are not swept.** Seeing `Status` makes it `tone`; seeing `error` as a tone makes it `danger`. Nothing reports a value as missing, unlisted, or in need of justification. The Vocabulary section is a reference for mapping and says so in its heading.

- **`naming.md` restates `tone` as a condition rather than a list**: a tone value names a colour role the system has, of which there are three kinds — semantic slots, the neutral hierarchy (`secondary`, `tertiary`, `inverted`), and any palette hue by name. Only `error` and `info` are wrong, and only the first has a rename.
- The "Left alone" section added in v0.8 is what surfaced all of this. With the old counting report the run would have read "1 renamed" and the cause would have been invisible.

### Added — 2026-08-24 (Indicator splits)

- `Indicator` carries semantic status tones and the full categorical palette on one `tone` property, and one property cannot mean both. It becomes two components — `Indicator Status` for the semantic tones, a second for the hues — which is also how it was arranged before. Recorded in the component's registry entry; the work is Stage 4.
- The name order follows [`naming.md`](docs/foundations/naming.md) §2: the component's own name leads, so `Indicator Status`, not `Status Indicator`.

### Added — 2026-08-24 (how components are organised)

- **A slash may only be used where the last segment is a name that stands on its own.** Figma names an instance after the last segment and drops the rest of the path, so `Button / Base` becomes a layer called `Base` — meaningless in a layer tree — while `Tabs / Tab Item` becomes `Tab Item`, which is not. Related components that cannot share a path share a **prefix** instead: `Button Base`, `Button Hollow`. That prefix is also what Figma itself uses to decide components are related.
- **A slash group is a category, never a claim about containment.** A component used inside another stays top-level; `Tab Item` is not filed under `Tabs`. What is composed of what lives in the registry's `children` and `parents`, where it is checkable — a folder name is not.
- **Components used inside others stay public and unprefixed.** No `_` marker: publishing them is required for composition, so a marker prevents nothing, and a prefix lands in every nested instance and clutters the tree it was meant to help. Where a component is normally used inside another, its Figma description says so — visible in the Assets panel and in Dev Mode, free in the layer tree. Pagination's page links stay available for anyone building a custom paginator.
- **A visual treatment that shares anatomy and API is a `style` value, not a component — except where the variant matrix would make the set too large.** Button's base, hollow and ghost are conceptually `style`; they are separate components because a third dimension over `tone` × `size` × `state` triples the set and Figma's performance suffers at that size. Recorded in [`docs/components/README.md`](docs/components/README.md) as a declared exception, in the sense that section already defines: the contract says these are separate components and says the reason is a Figma limit, not a difference in the components. A Svelte implementation has no such limit and may expose one component with a `style` prop.

### Added — 2026-08-24 (two audiences)

- [`charter.md`](docs/charter.md) now distinguishes **the library's users from the infrastructure's user.** `docs/`, `tools/`, `tokens/` and `skills/` serve one person today, so a warning there aimed at nobody is clutter. Figma component names, their descriptions and the component documents are read by whoever designs with Stylos, and that set is meant to grow. The distinction is what decides whether a signal earns its place — the two were being conflated, which made "nobody would do that" look like an argument in both directions.

### Changed — 2026-08-24 (naming-cleanup, second pass)

- **A name collision is usually a name that is not specific enough.** Only a genuinely uniform list — five items, six page links — produces a real collision, and those are numbered. If one name fits two unrelated layers, they are two different things and each needs the name that says which; the skill now looks for the more precise name instead of resolving the conflict.
- **The breakage warning is removed.** The skill said to flag renames that could break a public API or existing instances, without saying which those are — a warning with no case behind it, so it either fires on everything or on nothing. Nothing leaves the library file until the library is published, and instances inside the file follow their component. The paragraph now records that, and records that publication is when to revisit it.

### Changed — 2026-08-24 (`stylos-naming-cleanup` v0.8)

- **One `Vocabulary` section replaces five copies.** The property values were stated in the variant-properties section, the size section, a "Meaning of common variant properties" section, the mappings table and the quality bar. Five copies is why `tone` ended up with two different lists that agreed with neither each other nor the tokens. The other sections now refer to the one.
- **The vocabulary marks each list as closed, vocabulary, or open** — a distinction the skill never made and that caused most of the confusion here. *Closed*: a value outside the list is a violation (`state`, `validation`, `size`, the booleans). *Vocabulary*: the words are fixed but the per-component subset is not, so offering only some is fine (`tone`). *Open*: the values belong to the component and only the naming convention applies (`type`, `style`, `orientation`, `alignment`, `position`). Without the third kind, `primary` and `secondary` sat in a global list of "good values" as though every component shared them.
- **Mappings are per property.** A flat list of values cannot map correctly: `Error` → `error` is right on `validation` and wrong on `tone`, where it is `danger`. That flat list is how the dead colours survived.
- **Four stale facts removed.** `density` (dropped from the system, and it appeared in three places); `size / xs` … `size / xl` presented as correct token naming, which the scale never used — it is `s-1_000`…`s-7_000`; `error`, `info` and `neutral` as tone values; `regular` and `compact`, which were density values.
- **The canonical property order now states its principle** — a property that changes the meaning of what is below it comes first — so an unlisted property can be placed by reasoning instead of by memory. Also added to [`naming.md`](docs/foundations/naming.md) §8, which is where the rule belongs.

### Changed — 2026-08-24 (how the skill applies and reports)

- **It applies directly instead of asking first.** The two-stage default meant every ordinary run produced a plan and waited. A rename is reversible and Figma keeps undo, so the gate bought nothing: a forty-line plan gets approved unread, which is worse than no gate because it looks like review. Confirmation now happens only where §Ambiguity rules already required it — a name a human has to choose — and about those names specifically.
- **The report shows the resulting state, not a list of edits.** "Is this right now" is a state; "what did you touch" is a diff, and the second was being printed for the first question. Closed properties are shown in full including unchanged values, because a missing `focus` is visible in a complete state set and invisible in a diff. Properties print in canonical order, so a wrong order shows itself.
- **"Left alone" is now required in every report.** Counting renames hid the skips, and a skipped name is exactly what a report exists to surface.
- **What the API cannot do is handed over as an instruction, not a sentence.** Property order cannot be changed through the Plugin API without breaking instance bindings, so it is always manual — and it was being emitted as `has active page → active page text → … → has page 6`, a horizontal chain with an ellipsis, to be carried out in a vertical panel by dragging. It is now a numbered list of the target order with every entry spelled out, and what is wrong stated once in prose underneath.
- `→` now means one thing in a report — "was renamed to". It previously also meant "comes before", in the same document.
- **Renames are passed down as finished pairs**, never as an intent. The Figma Agent delegates the actual mutation to a sub-agent that does not see the skill, so a constraint like "do not change auto layout" never reaches it; an instruction naming both ends of a rename has nothing else it could do.

### Removed — 2026-08-24 (`stylos-text-sizing`)

- **The skill is gone.** It bound font size and line height to `Text Size / [measure]` — a variable path Figma no longer has, so it would have failed on every component it touched. Beyond that it restated the Element and Object size→measure profiles that [`typography.md`](docs/foundations/typography.md) authors, which that document had already flagged as a duplicate waiting to drift; it performed a one-time operation, where the recurring need is the *check* that `component-integrity-check` already covers; and it was the narrowest of the four, one property pair on one layer, carrying its own version and its own slot in the imported document for that.
- Removed from the build target's include order and from the skills table. `typography.md` is now the only copy of the profiles. `src/shared/` no longer lists the size values as duplicated logic — only `naming-cleanup` uses them.
- If the mechanical application across five variants is wanted later, it belongs inside a broader component-building skill rather than as a skill of its own.

### Changed — 2026-08-24 (what a skill may restate)

Two rules added to `skills/README.md`, both learned from `naming-cleanup` carrying two different `tone` lists, neither matching the tokens:

- **A closed list may be restated in a skill; an authored rule may not.** Figma Agent reads one document and cannot reach the repository, so `state`, `validation` and the canonical size values have to be written in verbatim — they are short, stable, and changing one means changing both places. A rule that carries reasoning belongs in `docs/foundations/` and is cited, not retold.
- **A list of examples is not a whitelist**, and a skill that illustrates values has to say so — otherwise the illustration is later enforced as the permitted set. This is what happened to `tone`, whose values are a vocabulary each component draws from rather than a set every component must satisfy.

An earlier proposal to *generate* these lists into the skills at build time is withdrawn: there is nothing to generate them from. `size` and `state` are not tokens and have no machine-readable source, and the drift that prompted the idea was in an example enumeration, which generation would not have touched.

### Changed — 2026-08-24 (Stage 3 folded into Stage 5)

- **Tokens-to-CSS is no longer its own stage.** Custom properties can only be proved by something rendering with them, and nothing renders until the package exists — so a week of generation ahead of S5 produced output with no reader and no test. It is now the first step of S5, with the mode scoping, slot layer and cumulative shadow composition the foundations settled. Requirement 2 of the definition of done is unchanged; it is satisfied inside S5.
- The total is unchanged at **26 weeks** — the week did not vanish, it moved next to what consumes it. The critical path is now a single line: S0 → S4 → S5 → S6.

### Added — 2026-08-24 (the registry becomes readable — SPEC 0002)

- **`npm run registry:view` writes `build/registry.html`**, one self-contained file over the 96 registry entries: filter by level and role with counts visible before filtering, search, sort by any column, and a detail panel where `parents` and `children` are links that select that component. Following a relation used to mean finding and opening another file. CSS, JavaScript and data are inlined because the file is opened over `file://`, where fetching a sibling JSON is blocked — a two-file design would have failed silently in exactly the situation it is built for. No CDN, no font, no dependency, no socket. The output is gitignored: it is derived, cheap to rebuild, and committing it would put a 96-row diff into every registry change.
- **Two flags, both derived, neither authored.** `documented` is whether the component's Markdown document exists at the mirrored path; `linked` is whether a Figma node has been recorded. Nothing has to be remembered or ticked for either to become true. There is deliberately no status field: lifecycle is point 20 of `STANDARD.md` and belongs in the component's document, and a second place to record it would be the wrong one.
- **A `figma:` block in the registry schema** — `file_key`, `node_id`, `last_verified`, all optional. The `file_key` belongs to the entry rather than the repository, because components live in two Figma files. Both parts are copied straight out of the address bar — `node_id` in the URL's dash form — and the link is built from them rather than stored: a stored URL rots in a way the parts do not. There is no `type` field: nothing reads a node's kind, and Figma reports it itself when anything asks. Filled in as each component is opened in Figma for other reasons; there is no bulk sync and there is not going to be one.
- **`npm run validate:registry` now separates contradictions from judgements.** Fail (exit 1): a dangling reference, two files claiming one `id`, a file away from the path its `id` implies, a level outside the five, a `figma` block that could not address a real node — a node id with no file key, or a file key that is not one of the two component files. Report (exit 0): a relation recorded on one side only, a child at or above its parent's level, an entry with no relations at all. Nothing is repaired automatically, because which side of a mismatch is wrong is a judgement.
- **Rows are grouped by level by default**, with a toggle. Grouping is a display mode, not a filter: `Clear`, and following a relation into a filtered-out row, both leave it as it was. Level is the only grouping — the other columns are filters instead.
- **`import.batch` is filterable and sortable**, as its own column and its own chip group. It is Airtable's build sequencing and says which components were meant to come first, which is a real question to ask of the set; it stays labelled by its origin and date wherever it is shown. `import.ready` stays out of the table for the reason SPEC 0002 §3.2 gives — a checkbox from 2026-08-20 would be read as current status.
- The validator now reads the files with the real reader in `tools/lib/yaml.mjs` instead of the regexes it carried, via a shared `tools/lib/registry.mjs` that the view builder also uses. The regexes could not have seen inside a `figma:` block, and the two tools cannot now disagree about what an entry is.

### Changed — 2026-08-24 (the registry is hand-edited, and says so)

- **Every registry file's header comment is replaced.** It used to say the file was generated and would be overwritten by re-running the importer; the registry README said the opposite. Hand-editing is the workflow, and the files now say that.
- **`import:registry` is removed from `package.json`.** `tools/import-component-registry.mjs` is kept as the record of how the registry came to exist — a one-time import that ran on 2026-08-20 — and now refuses to run without `--overwrite-hand-edits`, since it deletes and rewrites all 96 files rather than merging. Its output was checked to reproduce the current files byte for byte, so nothing was lost in the reformatting.
- **An empty list omits its key** rather than writing `[]`: the restricted YAML subset has no flow-collection syntax, and every reader of the registry now goes through it. Absent and empty mean the same thing.
- **The CSV export was less lossy than expected.** SPEC 0002 predicted real damage in the relations — Airtable's relational fields were known not to round-trip. There is none: all 962 child edges and 962 parent edges are reciprocal.

### Removed — 2026-08-24 (two checks that reported non-defects)

The 112 findings left over after the reciprocity check came up clean were not defects, and both checks that produced them are withdrawn. A report that is mostly noise stops being read, and takes the real findings down with it — the same argument that makes exceptions declarable rather than permitted.

- **A child at or above its parent's level** — 109 findings, 33 of them Avatar alone. The check assumed `level` is a containment hierarchy. It is a band of size, which is how [`sizing.md`](docs/foundations/sizing.md) uses it and all it has ever meant; nothing about composition was ever restricted by it. A 24px Avatar inside a 40px Input Text is unremarkable, and 58 of the 109 were object-inside-object, the band doing the least work.
- **Entries with no relations at all** — 3 findings: Date Picker, Dropdown, Popover. The check assumed every component is composed of something or contained in something, which nothing in the system says. All three are overlays: opened by a component rather than nested inside one. The schema has a single relation, composition, and it does not describe that, so their emptiness is accurate rather than missing.

Both were invented in SPEC 0002 rather than derived from how the system works, and the spec now records their withdrawal beside the checks that stayed.

### Changed — 2026-08-24 (Stage 2 closed)

- Stage 2 is removed from `PLAN.md`, which carries sequence rather than status. The schedule stands at **26 weeks**, and the critical path is now S0 → (S3 ‖ S4) → S5 → S6.

### Changed — 2026-08-23 (Figma is an implementation, not the contract)

- **A component's contract is authored in this repository; Figma and the future Svelte package are implementations of it.** `ARCHITECTURE.md` §1 said the opposite — that Figma was the source of truth for components, variants and states. It cannot be: a contract that two things must satisfy cannot be held by either of them. The concrete case is Figma's inability to give a frame both `hug` width and text truncation, which CSS can do. Read from Figma, that component's contract would say it does not truncate — false about the system, true only about the tool.
- The line drawn instead: **values are authored where they are judged by eye, contracts where they can bind more than one implementation.** Colours and dimensions stay in Figma and flow into `tokens/`. Authoring values in Figma is recorded as current practice rather than a permanent commitment.
- **Exceptions are declared, not permitted** ([`docs/components/README.md`](docs/components/README.md)). Where an implementation genuinely cannot comply, the divergence is recorded in the contract with its reason; an undeclared divergence is a defect. Same mechanism as `mode_dependent` in the token pipeline, and for the same reason: "differences are allowed" fills the report with noise until nobody reads it.
- **Figma comes first in time, not in authority.** A component is tried in Figma, then the contract is written from it *after review* — the review being where accumulated dirt is filtered rather than transcribed. This does not add a write path: checking Figma against the contract is not editing it.
- Corrected in `README.md`, `figma/README.md` and `docs/components/README.md`, all of which asserted Figma as the source of truth for components.
- Decision 0001 carries a dated amendment saying the same. Its citations to the deleted `master-document.md` are removed; the decision it actually records — one-directional, never write to Figma — is unaffected.
- `ARCHITECTURE.md` §1 still listed `tokens/_aliases.yaml`, which does not exist; references are stored inline in the token files.
- **A component's document path now mirrors its registry path** — `Table / TD Text` → `docs/components/table/td-text.md`. The two directories disagreed for any name containing `/`, and "is it documented" cannot be derived while they do.

### Changed — 2026-08-23 (Stage 2 rewritten)

- Stage 2 was four weeks of automated registry↔Figma reconciliation. Its output had no consumer: the registry's only stated consumer is a documentation generator that v0.1 explicitly excludes. What the registry actually lacks is a way to read it — the data left Airtable on 20 August and the reading surface did not, which is why Airtable is still where the owner looks. Rewritten as **make the registry readable**, one week, specified in SPEC 0002.
- Registry status is **derived, never authored** — a document exists, a Figma node is linked. The only status-like field today is `import.ready`, Airtable's checkbox at import time, which the registry's own README calls a snapshot rather than a live status.
- `figma:` per entry, filled as each component is opened for other reasons. No bulk sync step: the REST API does not reach unpublished components reliably, and the identifier is in the address bar exactly when it is needed.
- The schedule drops from 29 to **27 weeks**. Both reductions came from inspection, not optimism.

### Changed — 2026-08-23 (foundations closed)

- **The shadow composition is written down, and it is derivable.** `Elevation N` is not one shadow but a stack: layers 1…N in `shadow/color/base`, then layer N repeated in `shadow/color/primary` — N + 1 layers. Each layer is `0 elevation(k) elevation(k) spread(k)`, so X is always zero and **blur equals the Y offset**. That is why there is no blur token: it is not independent. The rule reproduces all six Figma effect styles exactly, which means effect styles never need exporting — the CSS build generates them from two number scales and this composition.
- Two consequences recorded in `effects.md`, both easy to get wrong: the stack is **cumulative**, so a generator emitting one layer per level is wrong above level 1; and every level carries a `shadow/color/primary` tint, so shadows are brand-coloured — and since that colour is a literal rather than a reference, rebinding the `primary` slot leaves all six behind.
- The `space` collection is now **`dimension`** (`dimension` and `dimension-scale`). Sizes and gaps are both lengths in the layout plane; a control's height is not spacing. `sizing.md` and `spacing.md` follow the new name.
- **Stage 1 is removed from `PLAN.md`.** Every document in `docs/foundations/` is confirmed and nothing left open in them blocks a component contract or the CSS build. Stage numbers 2–6 are kept as they were so references elsewhere still resolve.
- The schedule drops from 32 to **29 weeks**, and the long pole moves from foundations to S4. The stage budgeted at 6–8 weeks cost days — nearly all of it was ratification of what Figma already held.

### Changed — 2026-08-23 (Stage 1 closed down)

- **`density` is dropped.** It held a canonical slot in the variant-property order with no definition behind it. Removed from `naming.md` §8 rather than left as a placeholder for a dimension the system does not have.
- **The dark palette has no transformation rule, deliberately.** Measured across all 288 tokens: the dark ramp broadly inverts the light one — steps 900/950/975 reproduce light 100/50/25 almost exactly — but the deep steps diverge, lifted by 3–7 L% and desaturated, because a literal inversion gives unusable near-black surfaces. `color.md` now records the palette as authored rather than derived. A formula is not wanted: the same transform on different hues does not give equivalent results, so a rule written in numbers would be false at the first new hue group.
- **Ratio naming in `spacing.md` is ratified with its reason.** `s-1_500` means "one and a half bases", not "12 pixels", and that is the point — the scale exists so decisions are made in relations. The planned seven-way naming comparison is dropped; it would have reviewed a model that is already working for the reason it was chosen.
- **Radius and border are ratified.** Seven radius steps (0, 2, 4, 6, 8, 10, 1000) and two border widths (1, 2), all already matching `effects.md`. What remains open under effects is only the shadow scale.
- `effect/shadow/color/*` aliases `color/shadow/*` rather than duplicating it, so the question of where shadow colour belongs is closed. What is *not* closed: `color/shadow/primary` holds indigo/700's value as a literal, not a reference, so it will not follow a rebinding of the `primary` slot — and the SPEC 0001 §5.6 rule 7 check cannot see it, because it walks references.
- Skill repairs and the `tone=error` migration moved from Stage 1 to **Stage 4**, where the components they operate on are actually worked. `text-sizing` binds `Text Size / [measure]`, a collection Figma no longer has; which component sets carry `tone=error` is visible only in Figma, and recording it belongs with documenting each component.
- `PLAN.md` Stage 1 is down to two items: rename the collection, and define the shadow scale.
- `STANDARD.md` cited "open decision #14, settled by ADR 0015". Decision records were retired and no such file exists; the sentence now points at the stage that settles it.

### Changed — 2026-08-23 (theme contract)

- **The mode lives in `color`, not in the palette.** `color.md` claimed the opposite. The palettes are two sources; the semantic collection is the one with Light Mode and Dark Mode, and each mode picks a step from the palette of the same name. That is why they are separate Figma collections: two modes of one collection would only let a step change its value, while separate collections let a role choose a *different step* per mode. `tokens/_naming.yaml` already said this correctly — the document was the thing that was wrong.
- **The slot layer is named.** Every semantic role outside `*/special/*` resolves into exactly five hue groups: `base`→slate, `primary`→indigo, `success`→green, `warning`→amber, `danger`→red. Verified against `tokens/color.yaml`: 64 referencing roles, no sixth group. A client rebrands by rebinding those five, not by overriding roles.
- **Two kinds of role.** 66 slot-bound roles follow a rebrand; 44 hue-bound `*/special/*` roles do not, because naming a specific hue is their purpose — categorical colour for tags, statuses and series must not move when the brand does.
- `error` finished becoming `danger`. `background/error` and `border/error` were the last two holdouts; every other role had already moved.
- **A colour is not a state** ([`naming.md`](docs/foundations/naming.md) §4). `tone` names a colour, `state` and `validation` name a condition, and they map many-to-one: an input's `error` state takes the `danger` colour, and a destructive button is `danger` without any error being involved. `tone` loses `error` (a validation outcome), `neutral` (duplicate of `base`) and `info` (no such colour exists).
- **`naming.md` no longer treats a skill as a contract.** Its opening paragraph named `stylos-naming-cleanup` v0.7 "the operational contract" and gave the skill the last word, citing an `ARCHITECTURE.md` section that says nothing of the kind — §6 lists the normative places, and `skills/` is not among them; `skills/dist/` is explicitly derived. A skill takes the rules, it does not set them.
- `naming.md`'s `tone` row is a **vocabulary, not a whitelist**. Values are drawn from the five slots plus `inverted`; which subset a component offers is that component's business, and a Button and a Badge are not expected to match.
- The checkbox / radio variant property is **`is checked`** with values `false`, `true`, `mixed` — not `checked` with `unchecked`/`checked`/`indeterminate`. Under the `is` form the old values stopped parsing: `is checked = checked` says nothing.
- `color.md` listed four mode-dependent roles. There are three — `shadow/*` arrives as literals because Figma cannot bind a variable and change its opacity, so the mode rules never reach it. The SPEC 0001 example carried the same error.

### Added — 2026-08-23 (theme contract)

- SPEC 0001 §5.1 gains a `slots:` declaration and §5.6 a check for it: a role bound to a hue group outside the five fails. Such a role looks harmless in Figma but will not follow a rebrand, so the theme comes out half-changed silently.
- `PLAN.md` 1.8 — bring `tone` values in the Figma component sets onto the colour vocabulary. A breaking change to component APIs, cheapest now.

### Changed — 2026-08-23 (sizing)

- `docs/foundations/sizing.md` — the level→size mapping is recorded, and recorded as **a recommendation rather than a rule**. It says what a component of that level and size usually is, so a new one built to it lines up with what exists. Every other value on the scale stays available: a status indicator is 8px, below the smallest recommended Primitive, because at 12 it would read as enormous. That is not a violation and nothing flags it.
- The Element and Object runs are no longer open — both are written down, in token names rather than pixels so they cannot go stale.
- **rem is not part of the sizing scale.** A relative unit would earn its place if component dimensions derived from font size; they are set directly, so rem only adds a second base to reason about. It also collides with the token naming, where the ratio is to 8 and not to 16 — `s-1_500` is 12px, which is 0.75rem, and two different "one and a half" sitting next to each other is a defect waiting to happen.

### Added — 2026-08-23 (Figma files recorded)

- All five Figma files are now identified by key in [`figma/README.md`](figma/README.md): Styles, Components, GUI components, Playground, and the external Material Icons kit. The key is the URL segment after `/design/` — what the REST API addresses a file by, and without which nothing can ask Figma what it contains. This unblocks Stage 2.
- Two files the repository did not know about: the **Playground**, a scratch file for testing component behaviour, and the icon library as a specific addressable file.

### Changed — 2026-08-23 (Figma files recorded)

- The third Stylos file is **GUI components**, not "GUI Helpers" as the repository called it.
- The icon source is Google's older **Material Icons** set, not Material Symbols. `icons.md` claimed the latter. Different libraries; the one actually bound is the former.

### Removed — 2026-08-23

- `docs/master-document.md`. Its content moved into `docs/charter.md`, `ARCHITECTURE.md`, `docs/foundations/` and `docs/components/STANDARD.md`; the rest was superseded.

### Added — 2026-08-23

- [`docs/charter.md`](docs/charter.md) — purpose, character, the customization boundary, scope, four principles, and what success looks like.

### Removed — 2026-08-23

- **Six of seven decision records.** Kept: `0001` Figma connection model. Removed: skill version supersession, component levels and size-grid scope, frontend library foundations, proportional logic, token normalization.

  Not because they were wrong, but because a decision record is a commitment device, and at pre-alpha the friction it creates works against the search. Their content moved to where it is cheap to change and actually read: rules into `docs/foundations/`, work orders into `docs/specs/`, the frontend direction into `PLAN.md` Stage 5, the skill-version note into `skills/README.md`. Two of the six had already been contradicted by the system within a day of being written. See `docs/decisions/README.md` for the map and the rule for what earns a record from now on.

- **`docs/foundations/palette/`** — three `stylos-core-palette-*.json` files of unestablished origin, imported in error. They were a second copy of the palette, already diverging from `tokens/palette.yaml`, which is imported from Figma and self-verifying. `color.md` now describes the palette's structure and rules in text; values come from `npm run tokens:report`.

### Changed — 2026-08-23

- `PLAN.md` **no longer carries status.** No checkboxes, no "done", no paths to artifacts that may move. It carries sequence, gates and estimates; what is done is answered by the repository and by git. A plan that tracks state has to be edited whenever work lands and rots in between — the same failure as documentation that transcribes token values.
- `PLAN.md` — Stage 3 reduced from a four-week token pipeline to one week of CSS generation, the rest having been built. Estimate to v0.1 now ≈ 8–10 months.
- `docs/foundations/` — rules that lived in decision records are now stated in the foundation documents themselves, each with its justification in a sentence: the Element/Object size-grid boundary in `sizing.md`, the base-8 scale in `spacing.md`.
- **Prohibitions that guard against nothing were removed.** A rule saying the system is *not* something only earns its place if someone would plausibly do that thing. Two did not: the scale being "not Fibonacci-derived", and Cyrillic being "not a requirement". Both existed only because an earlier document had asserted the opposite; an abandoned decision is deleted, not written up as a ban. Both foundations now state what is true rather than what was dropped.
- `ARCHITECTURE.md` — four statements corrected that described a system no longer there: immutable dated snapshots, `docs/decisions/` as the destination for every material change, `figma/variables/exports/` as a derived artifact, and `tokens/_aliases.yaml` as an input. Open questions are now anchored to `docs/foundations/` and to the stage in `PLAN.md` that answers them.
- `docs/foundations/color.md` — rewritten around the two-layer structure and why the indirection matters, rather than around a snapshot.
- References to the removed records repointed across `ARCHITECTURE.md`, `naming.md`, `typography.md`, `spacing.md`, `sizing.md`, `color.md`, `STANDARD.md`, `registry/README.md`, `skills/README.md`, `tools/README.md`, `tokens/README.md` and `docs/specs/`.


### Added

- Initial repository structure: `docs/`, `figma/`, `skills/`, `tools/`.
- First native Figma Variables snapshot stored at `figma/variables/exports/2026-02-22.json`.
- Modular skill sources under `skills/src/`, one directory per skill.
- Skill compiler (`tools/build-skills.mjs`) producing `skills/dist/stylos-figma-agent.md`.
- Decision record: the Figma connection model (decision 0001).
- Interim decision: use Material Symbols as the icon source until a native Stylos icon set exists — see [docs/foundations/icons.md](docs/foundations/icons.md).
- Decision record: Component levels and size-grid scope *(record removed 2026-08-23; the rule now lives in `docs/foundations/sizing.md`)* — confirmed the five-level component taxonomy (Primitive, Element, Object, Widget, Layout) from the Airtable component registry, and confirms that shared size grids apply to Element and Object only, permanently — not an open gap for Widget/Layout, by design (widgets vary too much in size to share a rule; the skill can't know what kind of widget it's looking at). `docs/foundations/sizing.md` and `docs/foundations/typography.md` updated accordingly.
- Component registry imported: 96 components converted from the owner's Airtable "Components — Grid view" CSV export into one YAML file per component under `docs/components/registry/`, path mirroring each component's Figma `/` hierarchy. Fields: `level`, `role`, `flow_behavior`, `children`, `parents`, `notes`, and the original Airtable `batch`/`ready` values under `import:`. Raw CSV kept as an immutable snapshot at `docs/components/registry/import-source/2026-08-20-airtable-export.csv`. All 96 rows' parent/child references resolved cleanly against each other — no dangling references found on import.
- `tools/import-component-registry.mjs` (CSV → YAML, one-time-per-refresh bootstrap) and `tools/lint-registry.mjs` (validates references and levels), wired up as `npm run import:registry` / `npm run validate:registry`.
- Airtable is retired as the source of truth for this data going forward — see [docs/components/registry/README.md](docs/components/registry/README.md). Hand-editing the generated YAML directly, validated with `npm run validate:registry`, is the expected workflow; re-running the CSV importer overwrites hand edits and should be treated as a one-time bootstrap step, not an ongoing sync.
- Decision record: Frontend library foundations *(record removed 2026-08-23; the direction now lives in `PLAN.md` Stage 5)* — single `@stylos/ui` package, a small custom token script, plain CSS + custom properties, and a headless behaviour library. Decisions only; nothing was scaffolded.

### Changed

- `stylos-naming-cleanup` imported at **v0.7**. It resolves the naming conflict earlier documentation described as open (abbreviated `xs`/`s`/`m`/`l`/`xl` are now flagged as violations and mapped to the full-word canonical values). The master document should be updated to cite v0.7 and to close open decision item 7. Recorded at the time as decision record 0002, removed 2026-08-23; the note now lives in `skills/README.md`.
- `stylos-reference-reconstruction`'s source (`skills/src/reference-reconstruction/SKILL.md`) was missing the `metadata` block (owner/system/version) that the other three skills carry — added `version: 0.1` for consistency with the naming-cleanup, text-sizing, and component-integrity-check sources, and because the skill build script (`tools/build-skills.mjs`) requires a version to compile. No behavioral content was changed.

### Known gaps carried over from Downloads

Files that were **not** imported into this repository, pending an explicit decision on their provenance and role:

- `tokens.stylos-renamed.json`, `tokens.stylos-typed.json` — look like Tokens Studio interchange exports; Tokens Studio was treated as optional and non-authoritative, so these were not assumed to be current.
- `stylos-core-palette-light.json`, `stylos-core-palette-dark.json`, `stylos-core-palette-dark-reversed.json` — unclear whether these are a Figma-native export, a Tokens Studio export, or a hand-authored reference; not imported until their source is confirmed.
- `stylos-component-integrity-check-v0.1-SKILL.md` — superseded by v0.2, which is already the version imported here.
- `stylos-naming-cleanup-v0.5-SKILL.md`, `stylos-naming-cleanup-v0.6-SKILL.md`, `stylos-naming-cleanup .md` (undated), `SKILL.md`, `SKILL-current.md` — superseded by v0.7 or unclear which skill they represent; not imported.
