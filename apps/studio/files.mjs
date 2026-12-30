import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { isDeepStrictEqual } from "node:util";

export function verifyFiles(directory, row) {
  const { projectId, revision } = row;
  if (!/^artifacts\/[\da-f-]+\/published\/\d+$/.test(row.directory)) throw new Error("Invalid publication path.");
  const folder = join(directory, row.directory);
  const files = { "manifest.json": readFileSync(join(folder, "manifest.json")) };
  const manifest = JSON.parse(files["manifest.json"]);
  files["stylos.lock.json"] = readFileSync(join(folder, "stylos.lock.json"));
  const lock = JSON.parse(files["stylos.lock.json"]);
  if (manifest.projectId !== projectId || manifest.revision !== revision ||
      lock.projectId !== projectId || lock.revision !== revision ||
      !isDeepStrictEqual(lock, JSON.parse(row.record)) || !isDeepStrictEqual(manifest.system, lock.system)) {
    throw new Error("Publication and database disagree.");
  }
  for (const file of ["stylos.lock.json", "tokens.css", "figma-library.json"]) {
    const bytes = files[file] ??= readFileSync(join(folder, file));
    if (createHash("sha256").update(bytes).digest("hex") !== manifest.sha256[file]) {
      throw new Error("Publication checksum mismatch for " + file);
    }
  }
  return files;
}
