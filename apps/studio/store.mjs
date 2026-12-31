import { validateContrastPolicy } from "@stylos/engine";
import { randomUUID } from "node:crypto";
import { isDeepStrictEqual } from "node:util";
import { mkdirSync } from "node:fs";
import { join } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { copyProject, DEFAULT_PROJECT, publishedRevision } from "../../tools/lib/project.mjs";
import { publishFiles } from "../../tools/publication.mjs";
import { swatches } from "./sample.mjs";
import { connections } from "./connections.mjs";
import { historyService } from "./history.mjs";

export class RequestError extends Error {
  constructor(status, message, current) {
    super(message);
    this.status = status;
    this.current = current;
  }
}

const schema = `
  PRAGMA foreign_keys = ON;
  PRAGMA busy_timeout = 5000;
  PRAGMA journal_mode = WAL;
  CREATE TABLE IF NOT EXISTS projects (
    id TEXT PRIMARY KEY, name TEXT NOT NULL, description TEXT NOT NULL,
    createdAt TEXT NOT NULL, updatedAt TEXT NOT NULL, contrast TEXT NOT NULL,
    latestRevision INTEGER, publishedRevision INTEGER
  );
  CREATE TABLE IF NOT EXISTS connections (
    id TEXT PRIMARY KEY, projectId TEXT NOT NULL REFERENCES projects(id),
    name TEXT NOT NULL, createdAt TEXT NOT NULL, digest TEXT NOT NULL UNIQUE
  );
  CREATE INDEX IF NOT EXISTS project_connections ON connections(projectId);
  CREATE TABLE IF NOT EXISTS drafts (
    projectId TEXT PRIMARY KEY REFERENCES projects(id), version INTEGER NOT NULL,
    baseRevision INTEGER, system TEXT NOT NULL, configuration TEXT NOT NULL
  );
  CREATE TABLE IF NOT EXISTS revisions (
    projectId TEXT REFERENCES projects(id), revision INTEGER NOT NULL, record TEXT NOT NULL,
    PRIMARY KEY (projectId, revision)
  );
  CREATE TABLE IF NOT EXISTS publications (
    projectId TEXT, revision INTEGER, directory TEXT NOT NULL, publishedAt TEXT NOT NULL,
    PRIMARY KEY (projectId, revision),
    FOREIGN KEY (projectId, revision) REFERENCES revisions(projectId, revision)
  );
`;

// The first publication and the history table may originate in different releases.
const publicationHistory = `
  CREATE TABLE publication_events (
    eventId INTEGER PRIMARY KEY AUTOINCREMENT, projectId TEXT NOT NULL, revision INTEGER NOT NULL,
    publishedAt TEXT NOT NULL,
    FOREIGN KEY (projectId, revision) REFERENCES publications(projectId, revision)
  );
  CREATE INDEX event_project ON publication_events(projectId, eventId);
  INSERT INTO publication_events(projectId, revision, publishedAt)
    SELECT projectId, revision, publishedAt FROM publications ORDER BY publishedAt;
`;

function transaction(db, work) {
  db.exec("BEGIN IMMEDIATE");
  try {
    const value = work();
    db.exec("COMMIT");
    return value;
  } catch (error) {
    db.exec("ROLLBACK");
    throw error;
  }
}

function insert(db, project) {
  const { id, name, description, createdAt, updatedAt, contrast, latestRevision, publishedRevision, draft } = project;
  db.prepare("INSERT INTO projects VALUES (?, ?, ?, ?, ?, ?, ?, ?)").run(
    id, name, description, createdAt, updatedAt, JSON.stringify(contrast), latestRevision, publishedRevision);
  db.prepare("INSERT INTO drafts VALUES (?, 0, ?, ?, ?)").run(
    id, draft.baseRevision, JSON.stringify(draft.system), JSON.stringify(draft.configuration));
}

async function bootstrap(db, directory, seed) {
  const exists = () => db.prepare("SELECT 1 FROM projects WHERE id=?").get(DEFAULT_PROJECT);
  if (exists()) return;
  const { project, output } = await seed();
  const record = publishedRevision(project);
  transaction(db, () => {
    if (exists()) return;
    // A failed transaction can leave an unreferenced directory, never a partial publication.
    const folder = join("artifacts", randomUUID());
    publishFiles(join(directory, folder), record, output);
    insert(db, project);
    db.prepare("INSERT INTO revisions VALUES (?, ?, ?)").run(project.id, record.revision, JSON.stringify(record));
    db.prepare("INSERT INTO publications VALUES (?, ?, ?, ?)").run(project.id, record.revision,
      join(folder, "published", String(record.revision)), project.updatedAt);
  });
}

export async function openWorkspace(directory, { definition, engine, cssMetadata, figma }, seed) {
  mkdirSync(directory, { recursive: true });
  const db = new DatabaseSync(join(directory, "studio.sqlite"));
  try {
    db.exec(schema);
    await bootstrap(db, directory, seed);
    transaction(db, () => {
      if (!db.prepare("SELECT 1 FROM sqlite_master WHERE type='table' AND name='publication_events'").get()) {
        db.exec(publicationHistory);
      }
    });
  } catch (error) {
    db.close();
    throw error;
  }

  const query = `SELECT p.*, d.version, d.baseRevision, d.system, d.configuration
    FROM projects p JOIN drafts d ON d.projectId=p.id`;
  const latest = db.prepare("SELECT record FROM revisions WHERE projectId=? AND revision=?");
  function unpack(row) {
    if (!row) throw new RequestError(404, "Project not found.");
    const { version, baseRevision, system, configuration, contrast, ...project } = row;
    const saved = latest.get(project.id, project.latestRevision);
    const settings = JSON.parse(configuration);
    const changed = !saved || !isDeepStrictEqual(JSON.parse(saved.record).configuration, settings);
    return { ...project, contrast: JSON.parse(contrast), version, changed, draft: {
      projectId: project.id, baseRevision, system: JSON.parse(system), configuration: settings,
    } };
  }
  const get = id => unpack(db.prepare(query + " WHERE p.id=?").get(id));
  // Only the editor needs this immutable comparison. Keep it out of autosave responses.
  function publication(project) {
    if (!project.publishedRevision) return null;
    const saved = latest.get(project.id, project.publishedRevision);
    if (!saved) throw new RequestError(409, "Missing published revision.");
    const { system, configuration, revision } = JSON.parse(saved.record);
    return { system, configuration, revision };
  }
  function list() {
    return db.prepare(query + " ORDER BY p.id=? DESC, p.updatedAt DESC, p.id").all(DEFAULT_PROJECT).map(row => {
      const { draft, ...summary } = unpack(row);
      const { scale, corners } = draft.configuration;
      return { ...summary, system: draft.system, anchor: scale.anchor, radius: corners?.scale ?? 6, swatches: swatches(draft.configuration.colors) };
    });
  }
  function checkBuild(system) {
    if (system.build !== definition.system.build || system.version !== definition.system.version) {
      throw new RequestError(409, "This project needs its original Stylos build. The draft is unchanged.");
    }
  }
  function create(input) {
    const name = typeof input?.name === "string" ? input.name.trim() : "";
    const description = typeof input?.description === "string" ? input.description.trim() : "";
    if (!name || name.length > 80 || description.length > 240) throw new RequestError(400, "Invalid project details.");
    return transaction(db, () => {
      if (db.prepare("SELECT 1 FROM projects WHERE name=? COLLATE NOCASE").get(name)) {
        throw new RequestError(409, "Choose a different project name.");
      }
      const source = get(DEFAULT_PROJECT);
      const revisions = db.prepare("SELECT record FROM revisions WHERE projectId=? ORDER BY revision")
        .all(DEFAULT_PROJECT).map(row => JSON.parse(row.record));
      const project = copyProject({ ...source, revisions }, { id: randomUUID(), name, description });
      checkBuild(project.draft.system);
      insert(db, project);
      return get(project.id);
    });
  }
  function save(id, input) {
    const current = get(id);
    checkBuild(current.draft.system);
    if (!input || input.projectId !== id || input.build !== definition.system.build ||
        !Number.isSafeInteger(input.version) || !(input.baseRevision === null || Number.isSafeInteger(input.baseRevision))) {
      throw new RequestError(400, "Invalid draft identity or build.");
    }
    const contrast = input.contrast === undefined ? current.contrast : input.contrast;
    try {
      validateContrastPolicy(contrast);
      engine.resolve(input.configuration);
    } catch (error) {
      throw new RequestError(422, error.message);
    }
    return transaction(db, () => {
      const result = db.prepare(`UPDATE drafts SET configuration=?, version=version+1
        WHERE projectId=? AND version=? AND baseRevision IS ? AND system=?
        AND baseRevision IS (SELECT latestRevision FROM projects WHERE id=?)`).run(
        JSON.stringify(input.configuration), id, input.version, input.baseRevision, JSON.stringify(current.draft.system), id);
      if (!result.changes) throw new RequestError(409, "This draft has changed.", get(id));
      db.prepare("UPDATE projects SET updatedAt=?, contrast=? WHERE id=?").run(new Date().toISOString(), JSON.stringify(contrast), id);
      return get(id);
    });
  }
  const history = historyService({ directory, db, engine, cssMetadata, figma, get, publication,
    transaction: work => transaction(db, work), checkBuild, RequestError });
  return { ...history, connections: connections(db, history.download, RequestError),
    list, create, get, save, publication, definition, cssMetadata, close: () => db.close() };
}
