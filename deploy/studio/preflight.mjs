import { DatabaseSync, backup } from "node:sqlite";
import { createHash } from "node:crypto";
import { existsSync, readFileSync, readdirSync, cpSync, mkdirSync } from "node:fs";
import { join } from "node:path";
import { isDeepStrictEqual } from "node:util";

const json = file => JSON.parse(readFileSync(file, "utf8"));
const database = directory => join(directory, "studio.sqlite");

function verifyFiles(directory, row) {
  const { projectId, revision } = row;
  if (!/^artifacts\/[\da-f-]+\/published\/\d+$/.test(row.directory)) throw new Error("Invalid publication path.");
  const folder = join(directory, row.directory);
  const manifest = json(join(folder, "manifest.json"));
  const lock = json(join(folder, "stylos.lock.json"));
  if (manifest.projectId !== projectId || manifest.revision !== revision ||
      lock.projectId !== projectId || lock.revision !== revision ||
      !isDeepStrictEqual(lock, JSON.parse(row.record)) || !isDeepStrictEqual(manifest.system, lock.system)) {
    throw new Error("Publication and database disagree.");
  }
  for (const file of ["stylos.lock.json", "tokens.css", "figma-library.json"]) {
    const bytes = readFileSync(join(folder, file));
    if (createHash("sha256").update(bytes).digest("hex") !== manifest.sha256[file]) {
      throw new Error("Publication checksum mismatch for " + file);
    }
  }
}

export function preflight(directory, { definition, engine }, { fresh = false } = {}) {
  if (!existsSync(database(directory))) {
    if (fresh && readdirSync(directory).length === 0) return 0;
    throw new Error("Missing database. Refusing to replace existing Studio data.");
  }
  const db = new DatabaseSync(database(directory), { readOnly: true });
  try {
    db.exec("BEGIN");
    if (db.prepare("PRAGMA quick_check").get().quick_check !== "ok" || db.prepare("PRAGMA foreign_key_check").get()) {
      throw new Error("SQLite integrity check failed.");
    }
    const projects = db.prepare(`SELECT p.id, p.latestRevision, d.baseRevision, d.system, d.configuration
      FROM projects p LEFT JOIN drafts d ON d.projectId=p.id`).all();
    const source = db.prepare(`SELECT r.record FROM projects p JOIN publications pub
      ON p.id=pub.projectId AND p.publishedRevision=pub.revision JOIN revisions r
      ON r.projectId=p.id AND r.revision=pub.revision WHERE p.id='stylos'`).get();
    if (!source) throw new Error("Missing Stylos publication.");
    function check(id, system, configuration) {
      if (!isDeepStrictEqual(system, definition.system)) {
        throw new Error("Explicit build upgrade required for " + id + ". Keep the previous release.");
      }
      engine.resolve(configuration);
    }
    for (const row of projects) {
      if (!row.system || row.baseRevision !== row.latestRevision) throw new Error("Invalid draft " + row.id);
      check(row.id, JSON.parse(row.system), JSON.parse(row.configuration));
    }
    const published = JSON.parse(source.record);
    check("published Stylos", published.system, published.configuration);
    for (const row of db.prepare("SELECT * FROM publications JOIN revisions USING (projectId, revision)").all()) {
      verifyFiles(directory, row);
    }
    return projects.length;
  } finally { db.close(); }
}

// SQLite includes committed WAL entries. Artifacts are immutable and precede the database pointer.
export async function snapshot(directory, target, runtime) {
  mkdirSync(target, { mode: 0o700 });
  const db = new DatabaseSync(database(directory), { readOnly: true });
  try { await backup(db, database(target)); }
  finally { db.close(); }
  cpSync(join(directory, "artifacts"), join(target, "artifacts"), { recursive: true, errorOnExist: true, force: false });
  return preflight(target, runtime);
}
