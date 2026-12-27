# Library output

[Geometry playground](README.md) · `#output`

Keep four layers of responsibility.

1. The release owns the level proportions, ordered scale, shared spacing ladder,
   relationships and component bindings.
2. A project stores its anchor, step, spacing shift, both icon proportions, available
   densities and size window. The prototype has no per-component edits.
3. The resolver builds all positions, selects the requested window without
   renaming its sizes and calculates the geometry that reaches each binding.
4. Adapters project only selected sizes and densities. An instance inherits
   density and selects a public size. It has no additional spacing variants.

The experimental window is contiguous and contains Medium so the current
default remains available. The resolver accepts all nine such windows. The
playground offers five examples. Regular is required by the existing density
contract. All four supported density subsets are exercised by tests.

For example, publishing S, M and L leaves S on its previous step. The designer
chooses from three sizes. A change to the project spacing regenerates the
resolved values without adding variant axes. The variable projection places
Medium and Regular first for consumers with first-mode defaults.

## Evidence and limits

- 18 base scales × 3 densities × 5 sizes × 3 spacing shifts × 4 icon
  choices give 3,240 geometry contexts covering the release, project defaults
  and the lower and upper ends of the sliders.
- 16 Main × 11 Small percentages × 270 size contexts give 47,520 checks of
  rounding, fit and role bindings at neutral spacing.
- 18 scales × 4 density subsets × 9 windows give 648 selection checks.
- The CSS writer and experimental Figma variable data are compared for a
  three-size project at each of the 72 scale and density selections.

The playground generates local examples. The default spacing calculation now runs in the engine. Component recipes,
Figma plugin, lock format and contrast input remain unchanged. Production adoption
requires a migration decision, narrowed size APIs and Figma properties, shared
metrics for contrast and visual tests of the complete generated components.
