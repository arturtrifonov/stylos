// Fixed, local examples for this build. No live editor, storage or network.
import { readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { addHue } from "../../tools/lib/color-changes/model.mjs";
import { projectCoordinate } from "../../tools/lib/color-changes/projection.mjs";
import { copyProject, defaultProject, publishRevision, publishedRevision, saveRevision } from "../../tools/lib/project.mjs";
import { configurationOf } from "../../tools/lib/revision.mjs";

const root = fileURLToPath(new URL("../../", import.meta.url));
const at = (number) => `2026-12-26T12:0${number}:00.000Z`;

export function editPalette({ colors }) {
  colors.palette = addHue(colors.palette, "brick", "red");
  const point = { space: "oklch", lch: [52, 0.1, 180] };
  colors.coordinates["dark:teal/700"] = point;
  colors.palette["teal/700"].dark = projectCoordinate(point).hex;
  colors.roles["surface/bold/danger/default"].dark = "palette/brick/700";
  colors.specialScale["text/special/{hue}"].light = "palette/{hue}/800";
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
