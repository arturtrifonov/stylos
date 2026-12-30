import { DatabaseSync, backup } from "node:sqlite";
import { verifyFiles } from "../../apps/studio/files.mjs";
import { existsSync, readdirSync, cpSync, mkdirSync } from "node:fs";
import { join } from "node:path";
import { isDeepStrictEqual } from "node:util";

const database = directory => join(directory, "studio.sqlite");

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
    const projects = db.prepare(`SELECT p.id, p.latestRevision, p.publishedRevision,
        d.baseRevision, d.system, d.configuration, r.record AS publication,
        (SELECT max(revision) FROM revisions WHERE projectId=p.id) AS tip
      FROM projects p LEFT JOIN drafts d ON d.projectId=p.id
      LEFT JOIN publications pub ON p.id=pub.projectId AND p.publishedRevision=pub.revision
      LEFT JOIN revisions r ON r.projectId=p.id AND r.revision=pub.revision`).all();
    if (!projects.some(row => row.id === "stylos" && row.publication)) throw new Error("Missing Stylos publication.");
    // Old workspaces acquire their first events when opened for writing.
    const hasEvents = db.prepare("SELECT 1 FROM sqlite_master WHERE type='table' AND name='publication_events'").get();
    const last = hasEvents && db.prepare("SELECT revision FROM publication_events WHERE projectId=? ORDER BY eventId DESC LIMIT 1");
    function check(id, system, configuration) {
      if (!isDeepStrictEqual(system, definition.system)) {
        throw new Error("Explicit build upgrade required for " + id + ". Keep the previous release.");
      }
      engine.resolve(configuration);
    }
    for (const row of projects) {
      if (!row.system || row.baseRevision !== row.latestRevision || row.tip !== row.latestRevision) throw new Error("Invalid draft " + row.id);
      check(row.id, JSON.parse(row.system), JSON.parse(row.configuration));
      if (last && (last.get(row.id)?.revision ?? null) !== row.publishedRevision) {
        throw new Error("Publication history disagrees with " + row.id);
      }
      if (row.publishedRevision !== null) {
        if (!row.publication) throw new Error("Missing publication for " + row.id);
        const published = JSON.parse(row.publication);
        check("published " + row.id, published.system, published.configuration);
      }
    }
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
