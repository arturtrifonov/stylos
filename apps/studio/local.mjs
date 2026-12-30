import { fileURLToPath } from "node:url";
import { loadSystemInputs } from "../../tools/lib/engine-inputs.mjs";
import { defaultProject, publishRevision, saveRevision } from "../../tools/lib/project.mjs";
import { prepareFigma } from "../../tools/lib/figma-library.mjs";
import { loadRegistry } from "../../tools/lib/registry.mjs";
import { openWorkspace } from "./store.mjs";

export const root = fileURLToPath(new URL("../../", import.meta.url));

export async function initialPublication() {
  const revision = saveRevision(root, defaultProject(root), "Initial Stylos");
  const { project, output: { css, library } } = await publishRevision(root, revision);
  return { project, output: { css, library } };
}

export function releaseFigma(seed) {
  return prepareFigma(root, loadRegistry(root), seed.output.library.icons);
}

export async function openStudio(directory) {
  const seed = await initialPublication();
  return openWorkspace(directory, { ...loadSystemInputs(root), figma: releaseFigma(seed) }, () => seed);
}
