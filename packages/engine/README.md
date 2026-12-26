# @stylos/engine

Private TypeScript workspace for the [shared calculations](../../ARCHITECTURE.md#shared-calculations).
The entry point has no runtime dependencies. The release builder supplies data, and the caller owns the draft.

```ts
import { createEngine } from "@stylos/engine"
import type { SystemDefinition, ProjectConfiguration } from "@stylos/engine"

function preview(definition: SystemDefinition, draft: ProjectConfiguration) {
  const engine = createEngine(definition)
  return engine.resolve(draft)
}
```

Create one engine per release build and reuse it across drafts. The [Node loader](../../tools/lib/engine-inputs.mjs)
prepares the definition from the release. Only `inputs.definition` needs to cross a JSON boundary.
In Node, `resolvePrepared(inputs, configuration)` also runs the current style generators using the
already loaded source data. The revision reader checks compatibility before handing over a saved configuration.

In step 2.1 the engine checks the structure, allowed choices, palette completeness, coordinate
ranges and per-mode references. It returns an independent result with the system identity,
settings in release order and explicit colour choices. A tone choice never rebinds a role.
Consistency between coordinates and the display colour, size calculations and output rendering
still run in the adapters. See the [remaining steps](../../PLAN.md#shared-calculations).

Run `npm run check -w @stylos/engine` to check the types. Run `node tools/lib/engine.test.mjs`
for the portable bundle and project isolation checks. The installed UI package carries compiled
JavaScript from this same source.
