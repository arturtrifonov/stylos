# Studio, a product and one Figma library

Step 6.5 follows one invitation form through two publications on one
generator build. Use a fresh project copied from the current Stylos
publication. A and B label the project's own revisions. Neither label
refers to an archived revision of the default project.

| Settings | A | B |
| --- | --- | --- |
| Primary in both themes | Indigo | Green |
| Base size | 40 px | 46 px |
| Spacing | 0 | +2 |
| Medium radius | 6 px | 10 px |
| Button family | Linked, Round off | Round on |

Keep all sizes and densities available. Compare Medium at Regular density
in Light and Dark. On B the button radius is 23 px. The input and select
keep 10 px.

| Action | Published | Product | Figma library after sync | Separate design after acceptance |
| --- | --- | --- | --- | --- |
| Install A | A | A | A | A |
| Edit Draft B | A | A | A | A |
| Publish B | B | A | A | A |
| Pull in the product | B | B | A | A |
| Update and publish the library | B | B | B | A |
| Accept in the design | B | B | B | B |
| Republish A, leave Draft B | A | B | B | B |
| Return the library to A | A | B | A | B |
| Accept in the design | A | B | A | A |
| Pull in the product and rebuild offline | A | A | A | A |

## Automated run

After the root install, use Chrome and run these commands from the repository root.
The isolated Playwright dependency leaves the generator's lockfile unchanged.

```sh
npm ci --prefix tools/studio/e2e
npm run ui:build
npm run build -w stylos-studio
npm run studio:e2e
```

The check uses a temporary SQLite store, separate read tokens and the
[packed example](../../../apps/example/README.md). It edits and publishes
through Studio in Chrome. It compares the CLI status and lock, renders the
installed product and checks the form against the matching preview. The
first and final product builds must match byte for byte.

The panel downloader routes Connect to the local HTTP server. The built
plugin runs in the [Plugin API model](../../figma/stand-in.mjs). The check
reads the bound variables on the drawn controls, follows aliases in the
copied library and compares the two themes with Chrome. It checks
button size, radius, icon size, right padding, default and hover colours,
field sizes and radii, and the open Dropdown radius. It also checks
revocation, a wrong project or build, retry after
partial writes, instance links, text and swap overrides and repeat preview.
Native document layout and the final design column require the next run.

## Native run

**Hosted, second-account run pending.** The [single-account check](../../../docs/studio.md#figma-template-experiment)
used local exports in a private plugin. Record native results separately from CI.

1. Record the build and the two revision numbers in a disposable hosted
   project. Use the same build of the [plugin](../../../apps/figma-plugin/README.md)
   with its assigned ID and the [frontend package](../../../packages/ui/README.md#connect-a-product-to-its-project).
   Issue separate Connect tokens. Keep credentials out of the report.
2. With a second Figma account, duplicate the source into a workspace
   where that account can publish. Verify the default appearance, five size
   modes, themes, local aliases, shadows and nested instances without
   access to the original team libraries. Check that the plugin recognizes
   the copy. Use the hosted project URL and read token to preview and
   apply A. Publish the entire library once.
3. In a separate design, insert Input Text, Select, Dropdown and Button
   Base from the copy. Give the button a custom label and swap the
   leading icon. Record links to these instances and their main components,
   the chosen swap, text and the two appearances.
4. Follow the table. At each update, preview and apply the revision in
   the same library. Check Spacing goes from 0 to +2 and back to 0.
   Check the manual examples. Compare again and expect no pending changes.
   Publish the file and wait for publication to finish. Record the
   observed appearance in the design before and after accepting updates.
   Check the same instances still link to the same mains and keep both edits.
   Verify that the swapped icon matches the button label in both themes.
5. For each row record the observed CLI status, installed Figma
   revision, design evidence and any disagreement with the preview. Report
   unavailable observations as unverified. Revoke the test tokens when done.
   If a check fails, record the last successful step and the diagnostic.

The previous [single-account experiment](../../../docs/studio.md#figma-template-experiment)
used a bundled revision. It does not establish hosted access or the result
of accepting library changes across accounts.
