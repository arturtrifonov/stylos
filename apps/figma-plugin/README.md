# The Stylos plugin

## Connect a pair of template copies

1. Duplicate Foundations and Components into your workspace. Open **Connect**
   in the hosted Studio project and create a read token. Keep it in a password
   manager. The plugin uses it for the download and clears the input.
2. Run Stylos Studio in the Foundations copy. Paste the project URL and token.
   Leave Revision empty for the latest publication or enter a revision number.
   Preview and apply. Publish the entire library in Figma, including the
   `component` collection and its `stylos/publication` variable.
3. Open the Components copy on the same device. On updates and rollbacks,
   open **Assets → Libraries → Updates**. Select **Show updates for all pages**
   even when the current page shows no updates. Accept changes from your
   Foundations copy. Wait for the publication to finish before comparing.
4. Run the same plugin in Components. Select your
   published Foundations by file name and key suffix. Use the same URL, token
   and revision number. Review the proposed changes, apply and publish.
5. Insert a component in a separate design. Accept subsequent library updates
   there. To update or roll back the pair, repeat steps 2–4 in the same files.

A file stays with one project. Different pairs can use the same project.
For enabled libraries the picker reads the current name from Figma by
collection key. Otherwise it labels the saved name **last seen**. After
renaming a file, open the plugin in Foundations and reopen it in Components
to refresh that label. The key suffix stays the same.
The local index stores destination asset keys. To rebuild it, compare the
installed Foundations publication again, then reopen Components. A wrong or
stale publication stops the comparison. Verify access, publish all pending
changes and accept any pending library update in Components before retrying.
Only the private marks needed by the recipes and the swap placeholder are
included. No icon library is installed.

Use monochrome icons with a transparent background for swaps. The instance
provides the alpha mask. The component supplies the colour, even when the
replacement has its own paint bindings. A solid background would mask the
entire square.

## Prepare the templates (maintainer)

Build with `FIGMA_PLUGIN_ID=<assigned numeric ID> npm run plugin:build`.
Use the ID assigned by Figma for this plugin across all files and updates.
The build reuses an existing manifest ID. Without one it emits
`manifest.example.json` for configuration. Import the generated
`build/figma-plugin/manifest.json` in the desktop app. The
[manifest](https://developers.figma.com/docs/plugins/manifest/) requests
`teamlibrary` to look up names of enabled libraries. Network requests are
restricted to the hosted Studio Connect path.

Run the same plugin in two empty source files. Choose
`Foundations.template.json` first, apply and publish. Then choose
`Components.template.json` in the second file, apply and publish. The build
derives both inputs from Studio's pinned default Stylos revision and removes
the project binding. Only maintainers need these inputs. Distribute links to
the two prefilled Figma files after the native acceptance check. Update
original templates with the same role and keep one source pair per plugin.

**Verification status.** The automated Plugin API model covers duplicate
identities, installation, a stale publication, restoring disabled sizes,
multiple installations, edits to instances, rollback and repeat comparison.
The [Figma checks](../../docs/studio.md#figma-template-experiment) covered
the full library with bundled r2 data in one account. Before distribution, duplicate both
full templates from another account, check plugin metadata and permissions,
publish the copies and verify size modes, appearance and overrides in a
separate design through two revisions and a rollback. Follow the
[native acceptance sequence](../../tools/studio/e2e/README.md#native-run).

## Offline single-file tests

Rebuild the plugin and regenerate older JSON exports. The local plugin reads
`stylos-figma-library` version 2. Choose `published/<number>/figma-library.json` from a
[local publication](../../tools/README.md#local-project-revisions). Check the project and revision
in the panel. The plugin records them with the build ID after verifying the applied library.
A linked file accepts only the same project. Standalone generations without project identity
are still usable in unlinked files. The new flow has automated coverage with a Figma stand-in.

### Manual file comparison

1. Open the Figma file that holds the library of the product, or an empty one.
2. Open the plugin and choose `figma-library.json`.
3. Look at what would change: the setting, the new things, the variables and the components.
   Nothing is written until this point.
4. Press **Make the library** or **Update the library**.
5. Publish the library by hand. A plugin cannot do that.

## What it promises

- **It shows the changes first.** The look and the run are the same code (`write: false` in
  `tools/figma/apply.mts`), so the list is what the run does. The size of a hidden text is
  the one thing that only a run can check.
- **It saves a named version of the file before it writes.** If Figma cannot save one, nothing
  is changed. One step back in Figma undoes the whole run. Figma also counts a change of the
  page as a step.
- **It updates objects in place by stable keys.** On the first update of an existing v1 file,
  review the proposed links by old name, kind and parent. Keep the same Figma plugin ID so
  the next run sees its private data. A copied key, ambiguous match or incompatible type
  stops the update. Resolve the conflict and compare again.
- **It deletes nothing.** The panel lists objects that disappeared from the revision
  separately from unrecognised variables and variants. A retired mode keeps its values.
  A missing object can be created again, but its old instances may already be detached.
- **A run that stopped can be applied again**, and then it finishes.
- **The file knows what it has.** The release and the setting are kept in the data of the
  file, so the next person sees them too. A choice that changes nothing else in the file, such
  as a density that the product gave up, is applied for this reason.
- **It asks before it takes over a library that it did not make.** One author writes a
  library ([`ARCHITECTURE.md`](../../ARCHITECTURE.md) §1), and in such a file people may have
  drawn the things with the same names.
- **It refuses a library that is newer than itself**, because it may not know how to draw it.
  Earlier releases still need the supported JSON format.

## What it does not do yet

- **Show the release and the setting on the canvas.** Only the panel shows them.
- **Find uses of a density that the product gave up, or of a removed size, in other files.**

Colours alone go into the Stylos files that people draw with another plugin, Stylos Tokens,
which belongs to Colors ([`figma/README.md`](../../figma/README.md)).

## Files

| File | What it is |
| --- | --- |
| `code.mts` | the half that runs in the sandbox of Figma: reading the file, the plan, the run, the mark |
| `connect.mjs` | verified Studio download in the panel |
| `../../tools/figma/installation.mts` | roles, destination keys and dependency checks |
| `ui.html` | the panel, with the colours of Figma's own theme |
| `../../tools/figma/identity.mts` | stable keys, local IDs and collision checks |
| `../../tools/figma/apply.mts` | the code that draws, the same for the plugin and for a session |
| `../../tools/figma/stand-in.mjs` | a small stand-in for Figma, for the tests and for the page below |

```bash
npm run plugin:build   # build/figma-plugin/: code.ts and ui.html for Figma, preview.html to look at
```

`preview.html` opens in a browser without a server. It shows the panel with the stand-in
behind it and has two libraries to try. `npm test` runs the built plugin through the whole
way: a look, a run, another setting, a wrong file, a failed save and a run that stopped.

## Instance check for step 4.4

The automated tests use the generated library and a Plugin API stand-in. They compare
the IDs, property references and overrides before and after a rename, then check for
zero pending changes. The full generation covers 954 variants.

A separate native Figma check on 2026-12-28 used a two-variant control in an isolated
file. An instance had custom text, a visible nested instance and a swap from A to B.
Renaming the set, the text layers and the text property kept the main component ID,
the property suffix and all three rendered overrides. A repeat needed no renames.
This checked the native operations only. The built plugin and updates across published
files still need a live end-to-end check.
