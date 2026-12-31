import { createHash, randomBytes, randomUUID } from "node:crypto";

const digest = token => createHash("sha256").update(token).digest("hex");

// Keep product access independent of the draft, its version and the owner session.
export function connections(db, download, RequestError) {
  const project = db.prepare("SELECT publishedRevision FROM projects WHERE id=?");
  const list = db.prepare("SELECT id, name, createdAt FROM connections WHERE projectId=? ORDER BY createdAt DESC, rowid DESC");
  const insert = db.prepare("INSERT INTO connections (id, projectId, name, createdAt, digest) VALUES (?, ?, ?, ?, ?)");
  const remove = db.prepare("DELETE FROM connections WHERE projectId=? AND id=?");
  const access = db.prepare("SELECT 1 FROM connections WHERE projectId=? AND digest=?");

  function info(id) {
    const row = project.get(id);
    if (!row) throw new RequestError(404, "Project not found.");
    return { publishedRevision: row.publishedRevision, connections: list.all(id) };
  }

  function issue(id, input) {
    const name = typeof input?.name === "string" ? input.name.trim() : "";
    if (!name || name.length > 80 || /[\r\n]/.test(name)) throw new RequestError(400, "Enter a connection name up to 80 characters.");
    if (!project.get(id)) throw new RequestError(404, "Project not found.");
    const token = "stylos_" + randomBytes(32).toString("base64url");
    const connection = { id: randomUUID(), name, createdAt: new Date().toISOString() };
    insert.run(connection.id, id, name, connection.createdAt, digest(token));
    return { connection, token };
  }

  function revoke(id, connectionId) {
    if (!remove.run(id, connectionId).changes) throw new RequestError(404, "Connection not found.");
    return { revoked: connectionId };
  }

  function read(id, authorization, revision, name) {
    const token = /^Bearer (stylos_[A-Za-z0-9_-]{43})$/i.exec(authorization)?.[1];
    if (!token || !access.get(id, digest(token))) throw new RequestError(401, "A valid project token is required.");
    // Only the discovery manifest follows the pointer. Everything else is pinned.
    if (revision === undefined && name === "manifest.json") revision = project.get(id)?.publishedRevision;
    return download(id, revision, name);
  }
  return { info, issue, revoke, read };
}
