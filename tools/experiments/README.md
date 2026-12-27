# Project proportions and spacing experiment

Run `node --test tools/experiments/geometry.test.mjs` to reproduce the measurements.
The experiment uses the current release and the seven registry entries with a `look`.
No changes to project files, generated packages or published revisions are required.

## Candidate project data

Pass the scale and density choices to `geometryLab().resolve(setting, profile)`.
The second argument is a JSON object. The following example changes several choices together.

```json
{
  "proportions": { "element": 0.6, "actionText": 0.45, "controlText": 0.4 },
  "spacing": {
    "steps": { "1000": 14 },
    "roles": { "actionInline": 1200, "itemBlock": 700, "betweenActions": 1000, "betweenItems": 500 }
  }
}
```

- A proportion is a share of the resolved object height. The main icon and the nested element
  share a proportion. Secondary icons follow the primitive. Text roles use the font scale.
- A step edit changes the base value of an existing named step at the reference height.
  All its consumers follow it. The ordered scale must still resolve across densities.
- A role chooses a middle step or five ordered steps from XS through XL. A role edit
  changes only the corresponding uses. Removing a choice restores the release default.
  The list's inline padding, top padding, bottom padding and gap between items have
  separate bindings. An item's vertical padding can move independently of the icon gap.
- Remaining space around a centred part, optical corrections and the text inset next
  to an icon are calculated. They do not take spacing multipliers.

## What this checks

The output contains values by density and size, example geometry findings, CSS custom
properties and the variable collections used for Figma. Tests compare existing values
across 18 scales, three densities and five sizes. A second pass checks all four density
subsets per scale with a JSON round trip and independent variable lookups.

Treat malformed references and missing scale values as input errors. Keep measurable
geometry problems visible while editing. For example, an icon proportion of 0.56 and
text proportion of 0.55 yield 34 px and 36 px for a 62 px control. The current item
recipe would then need a negative text inset. The relative sizes of padding inside a
filled button and the gap outside it alone provide no evidence of a defect.

## Integration boundary

The profile is experimental. The current revision reader has no fields for it. Moving it
into the engine requires explicit versioning or migration, a shared calculation used by
contrast checks, and stable role names in the release. The current Dropdown recipe
reuses one padding value for the sides, top and row gap. Its CSS, height limit and Figma
slot must consume the distinct bindings together. This experiment verifies the variable
data only. It does not publish to Figma or change component rendering or publication policy.
