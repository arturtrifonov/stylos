// Fixed, local examples for this build. No live editor, storage or network.
import { readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { loadSystemInputs } from "../../tools/lib/engine-inputs.mjs";
import { copyProject, defaultProject, publishRevision, publishedRevision, saveRevision } from "../../tools/lib/project.mjs";
import { configurationOf } from "../../tools/lib/revision.mjs";

const root = fileURLToPath(new URL("../../", import.meta.url));
const at = (number) => `2026-12-26T12:0${number}:00.000Z`;

export function editPalette(configuration) {
  const { engine } = loadSystemInputs(root);
  const rows = engine.editPalette(configuration, { kind: "addHue", hue: "brick", from: "red" });
  const { colors } = engine.editPalette(rows.configuration, {
    kind: "edit", target: { kind: "paths", paths: ["teal/700"] }, modes: ["dark"],
    operation: { kind: "color", value: { space: "oklch", lch: [52, 0.1, 180] } },
  }).configuration;
  colors.roles["surface/bold/danger/default"].dark = "palette/brick/700";
  colors.specialScale["text/special/{hue}"].light = "palette/{hue}/800";
  configuration.colors = colors;
}

export async function examples() {
  const saved = saveRevision(root, defaultProject(root, at(0)), "Standard look", at(0));
  const { project: stylos } = await publishRevision(root, saved, 1, at(0));
  const copy = copyProject(stylos, { id: "example", name: "Example" }, at(1));
  const first = saveRevision(root, copy, "Start with Stylos", at(1));
  const settings = JSON.parse(readFileSync(new URL("revisions/2.json", import.meta.url), "utf8"));
  first.draft.configuration = configurationOf(root, settings);
  const second = saveRevision(root, first, "Smaller controls in teal", at(2));
  editPalette(second.draft.configuration);
  return saveRevision(root, second, "Custom palette and dark binding", at(3));
}


// Refresh only this deterministic fixture after changing release inputs.
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const { project } = await publishRevision(root, await examples(), 1);
  writeFileSync(new URL("stylos.lock.json", import.meta.url), JSON.stringify(publishedRevision(project), null, 2) + "\n");
}
