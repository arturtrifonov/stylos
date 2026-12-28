# The Stylos plugin

A person makes the Stylos library in a Figma file with it, and updates that library when the
setting of the product or the release of Stylos changes. The library is the one that
`npm run components:generate` describes: the variables, the shadows and the component sets
([`tools/README.md`](../../tools/README.md)).

The local build includes Button Icon Base, Outline and Ghost. Each set has
100 variants. The generated library now holds 954 variants in total.
The checks use a plugin test environment. Running the new build on the
owner’s Figma file is separate.

**It is in the Figma account of the owner, and nobody else has it yet.** On 2026-12-24 it
changed the library of the test file from 34 px, 16 % and `teal` to 40 px, 20 % and `indigo`:

- Every value became the one of the chosen file, and every variant kept its identifier.
- The version of the file was saved before the run.
- One step back returned the values and the sizes of the components to what they were before.
- The first screen of the panel follows the light and the dark theme of Figma.

On the same day it made the library in an empty file, 40 px, 20 % and `indigo`, in about a
minute. The spread of the shadows was lost, because Figma sets it to 0 when it binds a colour.
The plugin now writes the spread once more. It listed the seven shadows as changes and put
them right in 5 seconds. The variables, the shadows, the 465 variants and their layers are now
the same as in the test file.

Later on that day the plugin in the account got the code that also draws Dropdown, Dropdown
Item Default, Button Inner and Select. This version has not run as a plugin yet. A session
ran the same drawing code in the test file, and a second run there changed nothing.

Since 2026-12-25 a library names the densities of the product and has the tones in a group of
their own. The plugin in the account has the code from before that, and it has to get the new
one first. It does not refuse such a library, because the release is the same. It would draw
the values right, but show the setting wrongly and not list a density that the product gave up.

## Project revisions in the local build

Rebuild the plugin and regenerate older JSON exports. The local plugin reads
`stylos-figma-library` version 2. Choose `published/<number>/figma-library.json` from a
[local publication](../../tools/README.md#local-project-revisions). Check the project and revision
in the panel. The plugin records them with the build ID after verifying the applied library.
A linked file accepts only the same project. Standalone generations without project identity
are still usable in unlinked files. The new flow has automated coverage with a Figma stand-in.

## What a person does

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

- **Read the address of a project.** There is no service yet that keeps the setting of a
  product, so the library comes as a file. The address comes with the service.
- **Show the release and the setting on the canvas.** Only the panel shows them.
- **Find uses of a density that the product gave up, or of a removed size, in other files.** No
  setting removes a size yet.

Colours alone go into the Stylos files that people draw with another plugin, Stylos Tokens,
which belongs to Colors ([`figma/README.md`](../../figma/README.md)).

## Files

| File | What it is |
| --- | --- |
| `code.mts` | the half that runs in the sandbox of Figma: reading the file, the plan, the run, the mark |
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

## In Figma

An account library of Figma takes two files, `code.ts` and `ui.html`, and gives the manifest
itself. Stylos Tokens lives there in the same way. A plugin with its own manifest needs the
desktop app of Figma, which Linux does not have.

Figma builds the code itself, and it refuses code that does not pass its check of types:

- The check is strict, and `@ts-nocheck` is not allowed. This is why the code is TypeScript.
- It knows no JavaScript of 2019 and later, such as `flatMap` and `Object.fromEntries`.
- It knows the names of a browser, so a type of our own cannot be called `Report`.

`npm test` checks the built file under the same conditions, so an error shows before the
upload. A session uploads the two files through its connection to Figma.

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
