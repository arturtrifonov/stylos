import { cpSync, mkdirSync, writeFileSync, mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { execFileSync } from "node:child_process";
import { build } from "rolldown";
import { initialPublication, root } from "../../apps/studio/local.mjs";
import { loadSystemInputs } from "../../tools/lib/engine-inputs.mjs";

const here = import.meta.dirname;
const out = join(root, ".local/studio-host");
rmSync(out, { recursive: true, force: true });
mkdirSync(out, { recursive: true });
const { definition, cssMetadata } = loadSystemInputs(root);
const seed = await initialPublication();
writeFileSync(join(out, "release.json"), JSON.stringify({ definition, cssMetadata, seed }));
cpSync(join(root, "apps/studio/dist"), join(out, "dist"), { recursive: true });
for (const name of ["Dockerfile", "compose.yaml", "site.caddy", "check-routes.sh", "connect-pocket-id.py", "manage.sh", ".dockerignore"]) {
  cpSync(join(here, name), join(out, name));
}
await build({
  input: join(here, "main.mjs"), platform: "node", external: /^node:/,
  treeshake: { moduleSideEffects: false },
  output: { file: join(out, "server.mjs"), format: "esm" },
});

// Run outside the repository so a missing dependency or file fails the package build.
const temp = mkdtempSync(join(tmpdir(), "studio-package-"));
try {
  cpSync(out, join(temp, "app"), { recursive: true });
  const data = join(temp, "data");
  mkdirSync(data);
  for (const command of ["init", "check"]) {
    execFileSync(process.execPath, ["server.mjs", command], {
      cwd: join(temp, "app"), env: { STUDIO_DATA: data }, stdio: "inherit",
    });
  }
} finally { rmSync(temp, { recursive: true, force: true }); }
console.log("Studio host:", out, definition.system.build);
