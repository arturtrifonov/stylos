import { writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { build, preview } from "vite";
import { svelte } from "@sveltejs/vite-plugin-svelte";
import { loadSystemInputs } from "../../lib/engine-inputs.mjs";
import { defaultProject } from "../../lib/project.mjs";

const root = import.meta.dirname;
const repo = resolve(root, "../../..");
const outDir = join(repo, ".local/colors-playground");
const { definition, cssMetadata } = loadSystemInputs(repo);
const configuration = defaultProject(repo).draft.configuration;
const options = { root, configFile: false, publicDir: false, base: "./" };
await build({
  ...options, plugins: [svelte()],
  build: {
    outDir, emptyOutDir: true,
    rollupOptions: { input: [join(root, "index.html"), join(root, "preview.html")] },
  },
});
writeFileSync(join(outDir, "sample.json"), JSON.stringify({ definition, cssMetadata, configuration }));
if (process.argv.includes("--build")) process.exit(0);
const server = await preview({
  ...options, build: { outDir },
  preview: { host: "127.0.0.1", port: 5186, strictPort: true },
});
server.printUrls();
