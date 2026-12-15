# Icons

Status: Confirmed
Scope: Where the icon set comes from, how it is delivered, and how an icon is used and named.

This guide defines the system rules for icons. The particular drawings and
their source are a preset, not a foundation rule; the preset currently shipped
by the repository is recorded below so that its implementation can be changed
without turning a vendor choice into a design requirement.

## Using an icon

### FND-ICONS-01 — An icon is chosen by function, not by resemblance

**MUST.** An icon is chosen for what it means, never because it looks like the mark in a reference.

Why: a mark matched by appearance brings with it the meaning it had in the other system. The mismatch shows only when someone reads the screen, not when they just look at it.

Serves: PRN-04.

### FND-ICONS-02 — An icon reaches a component through its public API

**MUST.** Set a component's icon through the public property it exposes for that role, such as `icon`, `leading icon` or `trailing icon`.

Why: the public API defines how the mark can change. Editing the component's internal structure bypasses that contract and may be lost when the component changes.

Positional names follow FND-NAMING-17, and the property names themselves are set in [naming.md](naming.md) §7.

Serves: PRN-06.

### FND-ICONS-03 — An icon keeps the system's size, stroke and optical treatment

**MUST.** Preserve the system's icon sizes and the active preset's stroke and optical treatment.

Why: these choices make the marks a consistent set. A local change to their proportions or treatment breaks that consistency without changing the declared preset.

Serves: PRN-01.

### FND-ICONS-04 — Logos and illustrations are content, not system icons

**MUST.** Product logos and meaningful illustrations are content assets and do not enter the icon system.

Why: the icon set is a vocabulary with one visual treatment. A logo has an owner and a specification of its own, and an illustration carries meaning that the set cannot normalise.

### FND-ICONS-15 — A product's own shape takes an icon slot through Mark

**MUST.** Put a shape the product owns, such as a service's logo, into a component's icon slot with Mark. Do not register it as an icon or give it the Icon class yourself.

Why: a registered logo becomes a name in the system's icon vocabulary, which FND-ICONS-04 keeps it out of, and it is repainted in the text colour even when its colours are what it is. Mark fits the slot as an Icon does, keeps the shape out of the set, and leaves its colours as drawn unless the product passes it the text colour.

Added 2026-12-13 (owner decision, after issue #101).

## The set

### FND-ICONS-05 — A set has one declared visual preset

**MUST.** Every system mark comes from the same declared icon preset. A call site does not choose a family, weight, fill or optical treatment.

Why: one preset is what makes the icons one set. Mixing families or treatments looks like several icon systems on one screen, and those choices belong to the set's owner, not to a call site.

### FND-ICONS-06 — State in a drawing is an explicit preset capability

**MUST.** A component uses a filled/unfilled or otherwise alternate drawing to show state only when the active preset explicitly supplies that state pair.

Why: a visual difference that happens to exist in one source is not a system state model. Treating it as one makes components depend on a preset detail that the next preset may not have.

## The delivery form: SVG, generated from the preset

### FND-ICONS-07 — Icons ship as SVG, never as an icon font

**MUST.** The set is delivered as SVG, never as an icon font.

Why: screen-reader behaviour is not the reason. Both forms handle it the same way, with `aria-hidden` on the mark and the name on the control (FND-ICONS-10). The reason is a kind of failure that an icon font cannot avoid:

- **The font does not load** — because of the network, CSP or a corporate proxy — and a ligature renders as the literal word: a button reads `delete_forever` instead of showing a mark. The accessible name is intact, but what the screen shows is not.
- **The reader has overridden fonts** — with Windows *ignore font styles*, Firefox with page fonts off, a dyslexia extension or a user stylesheet. The result is the same, and it affects exactly the readers the accessibility work is for.
- **The page is machine-translated.** Translation rewrites text nodes, so the ligature stops being a ligature and the icon disappears.

A second reason is specific to this repository: SPEC 0010 already decided that faces are *copied, never fetched*, so a font update is a deliberate commit with a diff. That decision ruled out the Google Fonts CSS API, subsetting included, before this one was made.

### FND-ICONS-08 — The delivered set is reproducible and committed

**RETIRED** 2026-10-21. The delivered icons were reproducible from their declared preset and committed with it, one SVG per mark named in the manifest.

Why: committing grew the set one mark at a time, and a consumer could use only the marks someone had already added. Drawing the whole preset takes about a second, so the build reproduces it every time and committed copies add nothing. Superseded by FND-ICONS-14.

### FND-ICONS-14 — The whole preset is reproduced from its declaration

**MUST.** Generate every mark of the declared preset from its pinned source in the build, so that any mark is available to a consumer and none is maintained by hand.

Why: a set grown one request at a time leaves a product waiting for a mark the preset already contains, or tempts it to trace one from elsewhere (FND-ICONS-05). Reproducing the whole preset from a pinned source keeps every mark available and every drawing traceable to one declaration; a change to the drawings arrives as a change to that declaration or to the pinned version.

Delivery keeps a consumer's footprint to the marks it uses: each mark is available on its own, and a mark is resolved by name once the consumer registers it. The package guide documents the [registration API](../../packages/ui/README.md#icons).

Checked by: `npm run ui:generate` — a mark registered by default that does not resolve to exactly one drawing stops the build; `npm test` draws the registered marks from the pinned font.

### FND-ICONS-09 — A generated icon file carries geometry alone

**MUST.** A delivered SVG holds the outline and nothing else — no size, no colour of its own, no ARIA.

Why: the same file has to be correct inline, in a sprite and inside a button. Size is a token and the accessible name belongs on the control, so a file that carried either would be wrong in two of the three places it is used.

## The accessibility contract

The same for every icon, whatever renders it.

### FND-ICONS-10 — An icon never carries the accessible name

**MUST.** An icon is always `aria-hidden="true"`, and on an inline `<svg>` also `focusable="false"`; the name lives on what the icon is inside.

Why: only the context of a mark can say whether it needs a name. An icon that names itself does one of two wrong things: it announces "image" inside a label that already reads correctly, or it hides the fact that the control has no name at all.

| Where the icon is | Where the name is |
| --- | --- |
| beside a label | nowhere — the icon is decorative, and that is the whole rule |
| alone in a control | on the control (`aria-label`, or visually hidden text inside it), saying what the action does rather than what the mark depicts |
| standalone and informative | visually hidden text beside it — not `role="img"` on the SVG |

Serves: PRN-04.

### FND-ICONS-11 — Colour is never the only carrier of an icon's meaning

**MUST.** An icon's meaning stays clear when its colour is not available.

Why: this is WCAG 2.2 SC 1.4.1 applied to the smallest element the system ships. A status set told apart by hue alone fails the readers the mark was added to help.

## Current default preset — Material Symbols Rounded

This is the preset the repository currently builds, not a rule that Stylos
icons must be Material. Its source, axes and the marks registered by default
live in the authored [`assets/icons/manifest.yaml`](../../assets/icons/manifest.yaml);
the build draws every name the pinned font package declares — the whole
catalogue — under FND-ICONS-14 ([`assets/icons/`](../../assets/icons/README.md)).
A replacement preset must continue to satisfy the rules above and the `Icon`
drawing contract, but may use different drawings, names and a generator
appropriate to its source.

Stylos supplies this preset. A consumer choosing another preset is responsible
for its assets and implementation integrations. A managed way to supply other
presets may be considered later; none is promised now.

The current instance is Material Symbols Rounded (Apache-2.0), `wght 500`,
`FILL 1`, `GRAD 0`, `opsz 20`. It was selected for this implementation because
it is available, comprehensive and works at the system's icon sizes. It does
not claim that Material is Stylos's visual language.

The generator instances that variable font rather than using the stock SVG
packages, which are drawn at a different optical size. That is a property of
this preset's source, not a requirement for a later source. Its variable axes
are fixed in the manifest; no call site receives an axis control.

The owner chose these parameters by visual comparison so that one optical
version works across the system's icon sizes. The preset supplies one drawing
per mark, scaled to the required footprint, with no second optical version.

The current preset provides only filled drawings. Stylos currently has no
component that uses a filled/unfilled pair to show state, so omitting the
unfilled version loses no behaviour the system currently supports. A state
pair is outside this preset's scope.

Figma authoring, library structure and the recorded alignment work are documented in [figma/icons.md](../../figma/icons.md).

## Preset authority and unresolved names

### FND-ICONS-12 — The published preset has one authority

**MUST.** Identify one authoritative artifact for each published preset and make its other representations match it.

Why: an icon mismatch cannot be resolved by taste at every component. One authority makes a replacement auditable and prevents the two representations quietly becoming different sets.

For the current default preset, the drawings the build generates from the manifest and the pinned font package are authoritative.

### FND-ICONS-13 — An unresolved icon renders nothing

**MUST.** Render nothing for an icon name absent from the set, without a fallback mark or warning glyph.

Why: a fallback can make a missing or incorrect property look like a valid choice. An empty place exposes the missing mark, while a magnifier where a trash can belongs silently changes the meaning.
