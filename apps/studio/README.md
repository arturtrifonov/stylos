# Stylos Studio

For the private Pocket ID deployment see [Studio host](../../deploy/studio/README.md).
The local command below always uses loopback and its own project directory.

Run `npm ci` in the repository root with Node.js 22.13+ or 24, then
`npm run studio`. Open [Studio](http://127.0.0.1:5174/). This command
generates the UI, builds the browser application and starts a local server.
After a build, `npm run start -w stylos-studio` restarts just the server.

## Editor appearance

Studio is a consumer of the hosted **Stylos** project. Projects shows the
installed UI revision. The workspace shows the active project's own Published
number. A fresh local database starts at r1 even if the editor runs on r2.
The editor lock never seeds or updates a database.

The Vite plugin reads the committed `stylos.json` and `stylos.lock.json` in
this directory. A checkout builds without the service or credentials. To
adopt a publication, generate the package first with `npm run ui:generate`
at the repository root. From `apps/studio`, use the
[standard CLI](../../packages/ui/README.md#connect-a-product-to-its-project).
On the first update from a machine, create a separate read token in the
hosted project's Connect panel and paste it at the hidden init prompt.

```sh
npx stylos init https://stylos.arturtrifonov.com/app/api/connect/stylos/
npx stylos status
npx stylos pull
```

Use `npx stylos pull --revision 2` to choose a numbered publication instead.
Review the lock diff and run `npm run studio:build` and `npm run studio:adoption`
from the root. Keep S and M available for the editor's controls. Commit the
verified lock. Updating the hosted UI requires a new deployment.

The editor takes colours, spaces, corners, icon sizes and elevations from
the installed revision. It uses shared buttons, icon buttons, fields,
toggles and a single-choice Switcher. Panel breakpoints, range controls,
multi-select size groups, native comparison options and gamut rendering
remain specific to Studio. Project card swatches show draft data. The
preview receives only the project's generated styles in its own document.

### Changing generator builds

If the target generator cannot read the installed lock, prepare the next
publication independently of Vite. Use the authoritative project history
and an explicitly migrated draft in a staging workspace. The
[offline publisher](../../tools/README.md#local-project-revisions) can save
and publish before any editor build. Verify the numbered files against
the manifest and use that publication's exact lock with the new generator.
Preserve the same history and publication on the host. A fresh local seed
has unrelated revision numbers and cannot substitute for that history.
The host still requires a separate data upgrade and successful preflight
for an incompatible release. No build command attempts to migrate live data.

## Try the workspace

1. Open Stylos and change the Medium base size. Wait for **Saved**.
2. Return to Projects and create a project. Its starting point is the
   published Stylos revision. The edit in step 1 stays in the Stylos draft.
3. Drag the base size slider and switch to Corners. Change the Medium radius.
   Undo once to restore the previous radius and keep the new size. Undo again
   to revert the whole drag. Redo with Shift + Ctrl/Cmd + Z.
4. Enter an address and select a role in **Team**. Try changing the base size
   with the list open. An invitation only changes the example. No email is sent.
5. Filter or sort members in **Toolbar**. Switch to **Components** and try
   Empty, Error, Read only and Disabled. Hover, press and focus are native.
   Return to Team. Changing the tool, theme, density or example keeps each
   example's inputs until page reload. Each project has its own set.
6. Switch to **Published** on Stylos. Its settings are read-only and use
   the same example inputs. Return to **Draft** to continue editing. Copies
   have no comparison until their first publication. Preview actions leave
   the draft, its autosave version and undo history alone.

## History

**Save revision** records the acknowledged draft with a title and optional
description. **History** lets you preview a saved revision, choose a baseline
and compare settings or resolved impact. Keep the same form open and switch
between the two versions above it. Known component coverage is partial.

An **Archived** revision belongs to another engine build. Select it to
inspect its build and download the original published files. Only revisions
of the current build appear in the comparison menu or change the preview.

**Save and publish** saves first. Review the saved revision against Published
and the current project policy. Cancel keeps the revision. Confirmation
checks the project version again and verifies the files before updating
Published. Select a released revision to download its files. **Republish**
serves the same verified files and leaves your draft alone.

**Restore to draft** copies inputs from a revision and keeps Published and
the project policy. Save pending edits as a checkpoint or explicitly discard
them. The next revision continues from the latest saved number.

## Connect

The [end-to-end check](../../tools/studio/e2e/README.md) follows one form
through two publications, independent updates and rollback. It lists the
automated checks and the separate steps to verify in a real Figma design.

For Figma, use the hosted URL and a read token in the
[plugin](../figma-plugin/README.md#connect-a-template-copy).
Apply the publication in one copy of the Stylos template. Publish that
file in Figma to use it in other designs.
The panel requests only the manifest and numbered Figma file.

Open **Connect** in a project. Copy the project URL. Name a connection,
choose **Create token** and save the token somewhere private. The secret
appears only once. Use a separate token for each consumer. **Revoke**
stops future reads immediately. Existing offline builds keep their files.

The base URL ends in `/app/api/connect/<projectId>/` on the host or
`/api/connect/<projectId>/` locally. Send `Authorization: Bearer <token>`
on every GET. Use HTTPS on the host. Keep the token out of URLs and git.
See [connect a frontend project](../../packages/ui/README.md#connect-a-product-to-its-project) for the packaged CLI.

| Relative path | Content |
| --- | --- |
| `manifest.json` | Current Published project ID, revision, system version and build, format versions and SHA-256 checksums |
| `<revision>/manifest.json` | The manifest pinned to this published revision |
| `<revision>/stylos.lock.json` | Full published revision for the offline build, including the revision message |
| `<revision>/tokens.css` | Generated stylesheet |
| `<revision>/figma-library.json` | Generated Figma library data |

Read the manifest first. Use its revision number in every following URL.
Check the returned project, revision, build and file checksums before
adopting the result. A project token covers every revision ever published
in that project. Invalid or revoked credentials return 401. An unpublished
project or revision returns 404 with a valid token. A failed file integrity
check returns 503. Keep the previous local files on failure.

## Geometry

- In Scale, switch between Small and Large. With Regular M at 48 px,
  XL moves between 64 and 68 px. Disable individual sizes. M stays
  available. At 100% a Regular 40 px button uses a 22 px icon.
  Choose 90% or 110% to adjust both levels together.
- In Density, include the modes to ship. Regular is required. Select a row
  to preview the Medium button in that mode without changing the draft.
- In Spacing, compare padding and gaps from −3 to +3. Expand Spacing scale
  for the distances. Table cells keep the same inset across sizes.
- In Corners, build a row from Medium or edit the five values individually.
  Automatic rebuilds the row from the nearest supported Medium. Undo returns
  to the manual values.
- Round by default affects linked families. In Families, toggle Round to pin
  a choice, then Reset to project to restore inheritance. Button and Input
  also offer Shadow. Compare static and interactive tags in Components.

## Colors

In **Foundations → Colors** select a step or drag its handle. Switch between
OKLCH and CIELCH. **Limit to sRGB** stops a drag at the first gamut edge.
**Whole row** shifts one channel across the row. **Group edit** can copy a
channel across a step, map points to sRGB or add an intermediate step.
Adding a row or step creates it for both themes. Other edits affect the
displayed theme unless **Edit both themes** is checked.

In **Semantic** choose a row for each tone and a step per use and state.
Use **Special** to change a template across all rows. **Preview** keeps
the inspector open beside the same live example used for geometry.
**Contrast** reports component and semantic checks and sets the project
policy for AA and AAA. **Import** previews a Colors change file against
the current draft. Cancel leaves it untouched. Applying creates one undo.

## Preview checks and measurements

After `npm run studio:build`, run `npm run studio:adoption` for the
[consumer check](../../tools/studio/adoption.mjs). It uses the real CLI
and Vite builds in two temporary directories against a disposable Studio.
It checks independent adoption and rollback, offline CSS, preview isolation
and failure on incompatible locks. CI runs this check.

The [browser check](../../tools/studio/browser.mjs)
starts an isolated local server, compares CSS with the generated publication,
checks keyboard use and open list alignment, changes projects, and verifies
draft isolation, comparison, publication, rollback and restore. It requires Chrome and an optional Playwright Core installation
outside the release dependencies. From the repository root run

```sh
lab=$(mktemp -d)
npm install --prefix "$lab" playwright-core@1.66.1
NODE_PATH="$lab/node_modules" node tools/studio/browser.mjs --bench
```

Omit `--bench` for the functional checks alone. Chrome 156 on Linux, headless
at 1360 × 900 with reduced motion, gave these illustrative times in ms.
The functional checks also cover 1024 px.

| Scale slider to paint | Median | P95 |
| --- | ---: | ---: |
| Team, closed list | 18.0 | 34.9 |
| Team, open list | 18.2 | 35.9 |

With the step 5.3 controls, the same check measured 15.4 / 31.6 ms
(median / P95) with the list closed and 19.8 / 34.4 ms with the list open.
The [geometry check](../../tools/studio/geometry.mjs) also exercises size subsets,
extreme combinations, an open Select, family overrides, undo and reload.

The trace alternates 40 and 44 px through real slider input events without
committing the edit. Discard ten warmups and measure 50 samples to the end of
the first Chrome Paint following the iframe style mutation. This excludes
physical display latency. With queued delivery and an extra animation frame
P95 was 56.0 and 58.5 ms respectively. The current editor delivers the first
input and same-origin style update synchronously and coalesces later events.
End-to-end P95 still exceeds one 16 ms frame.

The [palette experiment](../../tools/studio/experiment.mjs) repeats the
[engine baseline](../../tools/engine/README.md#repeatability-and-provisional-targets)
operation on Team with the list open. It uses 20 warmups and 100 samples.
P95 was 4.0 ms for the cell edit, 3.0 ms for resolution, 6.6 ms for the
combined live calculation including contrast, 3.0 ms for generating CSS and
13.1 ms from edit through layout. This last number excludes paint. It uses
the original validation in both engine operations. Within Studio a candidate's
validation, display and commit reuse one resolved result and stylesheet.

Replacing the full stylesheet and reading layout took 2.2 ms P95 versus
5.0 ms parsing the next sheet, comparing CSSOM declarations, patching changes
and reading layout. The experiment checks the button colour, height and list
width on each update. Keep full replacement and remeasure on geometry and
colour tools before adding a second path. Browser scheduling varies across runs.

## Data and recovery

The server listens on 127.0.0.1 for one local user. Set `STUDIO_PORT` to
change the port or `STUDIO_DATA` to choose another data directory (default
`.local/studio` at the repository root). Keep the SQLite database and
`artifacts/` together. The server creates the first Stylos publication once.
A different engine build cannot edit an incompatible draft. Run the original
build against its directory, or use a separate directory for a new build.

Keep the page open after a failed save and choose **Retry** when the server
returns. If the tab closed, reopen the same project in the same browser
profile at the same address and choose **Recover**. Recovery uses IndexedDB
and requires browser storage. When two tabs write the same draft, compare
their values before choosing **Use server draft** or **Replace with mine**.
The latter checks the server version again.

Run `node --test tools/studio/workspace.test.mjs` for the local service and
session tests. They use a temporary data directory and a random loopback port.


On 2026-12-30 the built 5.4 editor in local Chrome 156 at 1360 × 900
measured 22.3 ms median and 31.8 ms P95 from a Lightness key event for
Indigo 700 to paint after the Team stylesheet changed. The check verifies
the button background changed. It excludes the completion of the two
asynchronous gamut repaints. It measures 50 samples after 10 warmups.
