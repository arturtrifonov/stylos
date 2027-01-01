# The Stylos plugin

## Connect a template copy

1. Duplicate the [original Stylos library](../../docs/studio.md#connect-a-figma-library) into your workspace. Its variables, modes,
   styles, components and private functional marks are local to the copy.
2. Use the same plugin identity as the original. For the developer account
   plugin, download the published `figma-library.json` in Studio and choose
   it in Stylos Studio. For a desktop plugin with Studio Connect, create a read token and
   save it in a password manager. Run Stylos Studio in your Figma copy.
   Enter the project URL and token. Leave Revision empty for the latest
   publication or enter a revision number. The panel clears the token.
3. Preview and apply. The plugin verifies the resulting library before
   recording the project and revision. Reopen this same file to update or
   roll back. Each installation belongs to one project.
4. To use the library elsewhere, publish the file in Figma and insert
   instances in another design. Accept subsequent updates there.

Use monochrome icons with a transparent background for swaps. The instance
provides the alpha mask. The component supplies the colour, even when the
replacement has its own paint bindings. A solid background would mask the
entire square.

## Update the original (maintainer)

Build with `FIGMA_PLUGIN_ID=<assigned numeric ID> npm run plugin:build`.
Use the ID assigned by Figma for this plugin across all files and updates.
The build reuses an existing manifest ID. Without one it emits
`manifest.example.json` for configuration. Import the generated
`build/figma-plugin/manifest.json` in the desktop app. Network requests are
restricted to the hosted Studio Connect path.

Open the permanent original and apply a publication from project `stylos`.
Preview again to confirm there are no pending changes. Save a named version
and keep the same file for the next release. Its project binding stays in
the original. A duplicate receives an independent binding on first apply.

Only bootstrap a new original in an empty file from a published `stylos`
revision. A plugin with another ID cannot read the private identity marks
of this file. Keep examples and guidance outside the generated content.
Building the plugin does not generate a template or read the editor's lock.

**Verification status.** Automated coverage uses a Plugin API model.
The [earlier Figma checks](../../docs/studio.md#figma-template-experiment)
covered two files in one account. Before distribution follow the
[native acceptance sequence](../../tools/studio/e2e/README.md#native-run)
with a second account and a consuming design.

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
| `../../tools/figma/installation.mts` | template origin, local identity and project binding |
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
