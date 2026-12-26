# Stylos Studio

Target architecture agreed on 26 December 2026. [Architecture](../ARCHITECTURE.md) describes what works today. [The transition plan](../PLAN.md#transition-to-stylos-studio) gives the order of work and the checks for each step.

## A project in use

Open a project and try its Select on a real form. Change the corners of fields, open the list with the keyboard and compare the result with the published revision in both colour modes. Studio shows which other components use the same radius. The draft affects only the preview.

Publish the change once. The developer can pull it into the product, the designer can review and apply it in the project's Figma library, and an agent can look up the API and examples for the installed version. These actions can happen on different days. If the app uses revision 12, the Figma file has 13 and the editor has a draft based on 14, each surface should say so.

## Structure

| Part | Responsibility |
| --- | --- |
| Core | Holds the component contracts, foundations, rules, default values, assets and behaviour of a Stylos release. |
| Engine | Checks the inputs, resolves references and calculates the shared component model and the values for each mode and density. |
| Studio | Lets the owner edit, preview, compare and publish projects. Its server keeps drafts, revisions and published results. |
| Frontend, Figma and agents | Use the same release and project revision through the package, the Figma plugin and the component catalogue. |

These are boundaries within one system. One repository, one web application and one server process are enough. Keep file access, storage, network requests and Figma operations outside the calculations so the editor, server and local build can use the same engine.

## Two kinds of change

A **Stylos release** fixes the contracts, recipes, behaviour, assets, defaults and supported settings. Build the Svelte components, CSS, types, Figma component definitions and catalogue from those sources. A change to how Select handles the keyboard belongs in a release.

A **project revision** fixes the chosen release and everything needed to reproduce the project's look. This includes palette edits, role bindings, scales and exact asset versions. If a revision stores only differences, it must identify an immutable base. The original Stylos look goes through the same calculations as every other project.

```text
Contracts + rules + recipes + assets
                  │
            Stylos release ──────────── shared @stylos/ui package
                  │
          + project settings
                  │
          Revision of the project
                  │
          Shared calculations
            ├── styles and assets for the installed package
            ├── Figma library data for the plugin
            └── catalogue and project settings for Studio and agents
```

Changing a radius publishes a project revision and reuses the package. Switching a screen between light and dark or between available densities uses modes already in that revision.

### What the two libraries share

The contract gives each component a stable identity, public properties, parts, relationships, states and visual roles. A family recipe resolves the common decisions once, including which parts are present and which state takes priority. The web and Figma generators read that result.

For example, a disabled Select hides its arrow in both libraries. The web implementation handles focus, keyboard input, forms and browser events. Figma represents the state with variants, properties, variables and Auto Layout. A designer can show a hover state without adding a hover prop to the web API.

Keep the mapping from stable component and variant IDs to actual nodes with the project library. A reference to the original hand-drawn file cannot identify an instance in another project's library. Treat renames and removals as explicit changes and check their effect on existing instances.

## The workspace

**Projects** lists the available projects. **Current project** means whichever project the user has opened. Its header shows the selected name, Stylos release, revision and draft status.

| Area of the current project | What belongs there |
| --- | --- |
| Overview | Published revision, pending changes and the last known versions in use |
| Foundations | The project's visual settings and their effect on real components |
| Components | Live examples, properties, states, anatomy, dependencies, usage, code and the link to the project's Figma component |
| Patterns | Recurring compositions such as forms, tables and filters |
| Playground | Screens and compositions to try across modes, sizes and densities |
| Documentation | Principles, rules and guidance for the selected release |
| History | Draft, saved revisions, comparison and publication history |
| Integration | Frontend installation, Figma library updates and agent access |

Storybook remains the development workshop. Studio and the workshop use the same examples and real Svelte components. Documentation can render those examples or use captures of them. A separate hand-written copy of component markup would need its own maintenance. Isolate the preview so a change to the project cannot make the editor itself unusable.

### Foundations

| Area | Choices and constraints |
| --- | --- |
| Colors | Palettes, semantic roles, bindings and themes. Check actual foreground and background pairs across states. |
| Typography | Families, weights, type scale, line height and case. Check font availability, text metrics and wrapping. |
| Scale | Base control height, steps between sizes and the proportions of text, icons and controls. |
| Density | Available density modes and how they move related sizes together. |
| Spacing | Spacing scale, padding and gaps. Check that nested parts fit at the size limits. |
| Geometry | Corner radii and their relationships across containers, nested parts and focus rings. Preserve circles and pills. |
| Borders | Stroke widths and contrast across surfaces and states. |
| Elevation | Surface and shadow profiles in each theme. |
| Motion | Duration, easing and distance, including reduced motion and interrupted transitions. |
| Icons | Icon set, sizes and optical adjustments. |

A visual style can group these choices into a preset. Show which settings a preset changes and preserve deliberate project overrides. The release defines which choices are available. During migration, show which components support each choice.

## Publication and updates

1. Save against the expected revision so a stale tab cannot overwrite another edit. Saving a draft or revision leaves the published version alone.
2. Build and validate the selected revision before publishing it. Record the project ID, revision, exact Stylos build, data format versions and checksums of the results. A failed build leaves the previous publication available.
3. The CLI checks compatibility and writes the revision to `stylos.lock.json`. The product builds offline. Check its generated styles against the result from publication.
4. The plugin checks the data format, previews the changes and updates the project's library in place. Record the applied revision only after verification. A second run should find no changes. Report an interrupted update as incomplete.
5. Applying to a file, publishing a Figma library and accepting updates in design files are separate actions. Show when the file was last checked. Where no report exists, show its state as unknown.
6. Keep earlier revisions available. Check compatibility and instance preservation before applying an earlier revision, especially after renames or removals.

## Agents

Ship a machine-readable catalogue with the release. Combine it with the installed project's lock file and, when available, the mapping from its Figma library. Let agents check versions, find components, inspect allowed properties and composition, read examples and validate a screen. Start with a CLI that can return JSON. An MCP adapter can expose the same operations.

Skills explain the workflow. The catalogue supplies version-specific facts. An agent building a product uses the published components. An agent maintaining Stylos changes the source contract, recipe or platform behaviour and runs the corresponding checks.
