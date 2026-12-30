import { cpSync, mkdirSync, writeFileSync, mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import assert from "node:assert/strict";
import { pathToFileURL } from "node:url";
import { generateRevision } from "../../tools/lib/generator.mjs";
import { join } from "node:path";
import { execFileSync } from "node:child_process";
import { build } from "rolldown";
import { initialPublication, releaseFigma, root } from "../../apps/studio/local.mjs";
import { loadSystemInputs } from "../../tools/lib/engine-inputs.mjs";

const here = import.meta.dirname;
const out = join(root, ".local/studio-host");
rmSync(out, { recursive: true, force: true });
mkdirSync(out, { recursive: true });
const { definition, cssMetadata } = loadSystemInputs(root);
const seed = await initialPublication();
writeFileSync(join(out, "release.json"), JSON.stringify({ definition, cssMetadata, seed, figma: releaseFigma(seed) }));
cpSync(join(root, "apps/studio/dist"), join(out, "dist"), { recursive: true });
for (const name of ["Dockerfile", "compose.yaml", "site.caddy", "check-routes.sh", "connect-pocket-id.py", "manage.sh", ".dockerignore"]) {
  cpSync(join(here, name), join(out, name));
}
await build({
  input: join(here, "main.mjs"), platform: "node", external: /^node:/,
  treeshake: { moduleSideEffects: false },
  output: { file: join(out, "runtime.mjs"), format: "esm" },
});

// A recipe also imports CLI helpers. Keep their import.meta.url distinct
// from the entry script so their standalone commands never run on startup.
writeFileSync(join(out, "server.mjs"), 'import { main } from "./runtime.mjs";\nawait main(process.argv.slice(2));\n');

// Run outside the repository so a missing dependency or file fails the package build.
const temp = mkdtempSync(join(tmpdir(), "studio-package-"));
try {
  cpSync(out, join(temp, "app"), { recursive: true });
  const data = join(temp, "data");
  mkdirSync(data);
  function run(command) {
    execFileSync(process.execPath, ["server.mjs", command], {
      cwd: join(temp, "app"), env: { STUDIO_DATA: data }, stdio: "inherit",
    });
  }
  run("init");
  const { openRelease } = await import(pathToFileURL(join(temp, "app/runtime.mjs")));
  const store = await openRelease(data);
  try {
    const { id, draft } = store.create({ name: "Package check" });
    const identity = { projectId: id, build: draft.system.build, publishedRevision: null };
    draft.configuration.scale.anchor = 46;
    const saved = store.save(id, { ...identity, version: 0, baseRevision: null, configuration: draft.configuration });
    const result = store.command(id, "revisions", { ...identity, version: saved.version, baseRevision: null, title: "Test" });
    const [record] = result.history.revisions;
    store.command(id, "publish", { ...identity, version: result.project.version, baseRevision: 1, revision: 1 });
    const offline = await generateRevision(root, record);
    assert.ok(store.download(id, 1, "tokens.css").toString() === offline.css, "Bundled CSS differs");
    assert.ok(store.download(id, 1, "figma-library.json").toString() === JSON.stringify(offline.library, null, 2) + "\n",
      "Bundled Figma library differs");
    console.log("Bundled publication matches offline CSS and Figma.");
  } finally { store.close(); }
  run("check");
} finally { rmSync(temp, { recursive: true, force: true }); }
console.log("Studio host:", out, definition.system.build);
