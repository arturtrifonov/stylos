# Stylos Studio

For the private Pocket ID deployment see [Studio host](../../deploy/studio/README.md).
The local command below always uses loopback and its own project directory.

Run `npm ci` in the repository root with Node.js 22.13+ or 24, then
`npm run studio`. Open [Studio](http://127.0.0.1:5174/). This command
generates the UI, builds the browser application and starts a local server.
After a build, `npm run start -w stylos-studio` restarts just the server.

## Try the workspace

1. Open Stylos and change the Medium base size. Wait for **Saved**.
2. Return to Projects and create a project. Its starting point is the
   published Stylos revision. The edit in step 1 stays in the Stylos draft.
3. Drag the base size slider and switch to Corners. Change the Medium radius.
   Undo once to restore the previous radius and keep the new size. Undo again
   to revert the whole drag. Redo with Shift + Ctrl/Cmd + Z.
4. Type into a preview field and click **Add**. Switch theme, density or
   tools, visit another project and return through Projects. Each project
   keeps its own field values and button states until the page reloads.
   These actions leave the draft unchanged.
5. Reopen either project to see its saved settings. Undo history lasts only
   for the current page session and is separate for each project.

The [5.1 workspace](../../PLAN.md#first-studio-project) includes Input Text
and Button examples. The full form, remaining settings and controls for
saving revisions and publishing follow in later steps.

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
