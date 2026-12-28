import { fileURLToPath } from "node:url";
import { loadSystemInputs } from "../../tools/lib/engine-inputs.mjs";
import { defaultProject, publishRevision, saveRevision } from "../../tools/lib/project.mjs";
import { openWorkspace } from "./store.mjs";

export const root = fileURLToPath(new URL("../../", import.meta.url));

export async function initialPublication() {
  const revision = saveRevision(root, defaultProject(root), "Initial Stylos");
  const { project, output: { css, library } } = await publishRevision(root, revision);
  return { project, output: { css, library } };
}

export function openStudio(directory) {
  return openWorkspace(directory, loadSystemInputs(root), initialPublication);
}
