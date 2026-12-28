import { createHash } from "node:crypto";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import path from "node:path";

const json = (value) => JSON.stringify(value, null, 2) + "\n";

export function publishFiles(directory, record, output) {
  const { projectId, revision, system } = record;
  const files = {
    "stylos.lock.json": json(record),
    "tokens.css": output.css,
    "figma-library.json": json(output.library),
  };
  const sha256 = Object.fromEntries(Object.entries(files).map(([name, text]) =>
    [name, createHash("sha256").update(text).digest("hex")]));
  files["manifest.json"] = json({ projectId, revision, system, version: record.version, libraryVersion: output.library.version, sha256 });
  const target = path.join(directory, "published", String(revision));
  if (!existsSync(target)) {
    mkdirSync(path.dirname(target), { recursive: true });
    const temp = mkdtempSync(target + ".");
    for (const [file, text] of Object.entries(files)) writeFileSync(path.join(temp, file), text);
    renameSync(temp, target);
  }
  // Verify new output and existing publications against the same bytes and manifest.
  for (const [file, text] of Object.entries(files)) {
    if (readFileSync(path.join(target, file), "utf8") !== text) throw new Error(`Publication differs at ${target}/${file}.`);
  }
  return target;
}
