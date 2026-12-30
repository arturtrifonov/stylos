import { compareContrast } from "@stylos/engine";
import { randomUUID } from "node:crypto";
import { join } from "node:path";
import { isDeepStrictEqual } from "node:util";
import { REVISION_FORMAT, REVISION_VERSION } from "../../tools/lib/revision.mjs";
import { renderProjectCss } from "../../tools/lib/css-output.mjs";
import { renderFigma } from "../../tools/lib/figma-library.mjs";
import { publishFiles } from "../../tools/publication.mjs";
import { verifyFiles } from "./files.mjs";

export function historyService({ directory, db, engine, cssMetadata, figma, get, publication, transaction, checkBuild, RequestError }) {
  const files = db.prepare("SELECT * FROM publications JOIN revisions USING (projectId, revision) WHERE projectId=? AND revision=?");
  const events = db.prepare("SELECT eventId, revision, publishedAt FROM publication_events WHERE projectId=? ORDER BY eventId DESC");
  const revisions = db.prepare("SELECT record FROM revisions WHERE projectId=? ORDER BY revision DESC");

  function history(id) {
    const { version } = get(id);
    return { version, revisions: revisions.all(id).map(row => JSON.parse(row.record)), events: events.all(id) };
  }

  function download(id, number, name) {
    const row = Number.isSafeInteger(number) && files.get(id, number);
    if (!row || !["stylos.lock.json", "tokens.css", "figma-library.json", "manifest.json"].includes(name)) {
      throw new RequestError(404, "Published file not found.");
    }
    try { return verifyFiles(directory, row)[name]; }
    catch { throw new RequestError(503, "Published files failed verification."); }
  }

  function append(project, input, at) {
    const { id, draft, latestRevision } = project;
    const title = typeof input?.title === "string" ? input.title.trim() : "";
    const description = input?.description ?? "";
    if (!title || /[\r\n]/.test(title) || title.length > 100 || typeof description !== "string" || description.length > 2000) {
      throw new RequestError(400, "Enter a title up to 100 characters and a description up to 2000 characters.");
    }
    engine.resolve(draft.configuration);
    const revision = (latestRevision ?? 0) + 1;
    const record = {
      format: REVISION_FORMAT, version: REVISION_VERSION, projectId: id,
      revision, parentRevision: latestRevision, createdAt: at, message: [title, description.trim()].filter(Boolean).join("\n\n"),
      system: draft.system, configuration: draft.configuration,
    };
    db.prepare("INSERT INTO revisions VALUES (?, ?, ?)").run(id, revision, JSON.stringify(record));
    db.prepare("UPDATE projects SET latestRevision=? WHERE id=?").run(revision, id);
    db.prepare("UPDATE drafts SET baseRevision=? WHERE projectId=?").run(revision, id);
  }

  function select(id, number) {
    const row = Number.isSafeInteger(number) && db.prepare("SELECT record FROM revisions WHERE projectId=? AND revision=?").get(id, number);
    if (!row) throw new RequestError(404, "Revision not found.");
    const record = JSON.parse(row.record);
    if (record.projectId !== id || record.revision !== number || record.format !== REVISION_FORMAT || record.version !== REVISION_VERSION) {
      throw new RequestError(409, "Inconsistent revision identity.");
    }
    checkBuild(record.system);
    return record;
  }

  function prepare(project, record) {
    const { id, contrast, publishedRevision } = project;
    const { revision, configuration } = record;
    const report = engine.analyze(configuration, contrast);
    const previous = publishedRevision && select(id, publishedRevision);
    const changes = previous ? compareContrast(engine.analyze(previous.configuration, contrast).results, report.results) : [];
    const system = engine.resolve(configuration);
    const { findings } = engine.queries(system, { policy: contrast }).diagnose();
    const blockers = findings.filter(f => f.action === "block" && f.code !== "contrast").map(f => f.id);
    const warnings = findings.filter(f => f.action === "warn" && f.code !== "contrast").map(f => f.id);
    const prior = files.get(id, revision);
    const review = {
      revision, publishedRevision, policy: contrast, notices: report.notices, warnings, blockers, blocked: report.blocked || !!blockers.length,
      draftDiffers: !isDeepStrictEqual(configuration, project.draft.configuration),
      added: changes.filter(c => c.change === "new").length, fixed: changes.filter(c => c.change === "fixed").length,
      context: report.results.filter(r => r.checks.some(c => c.status === "requires-context")).length,
      republish: !!prior,
    };
    try {
      if (prior) verifyFiles(directory, prior);
      const css = renderProjectCss(system, cssMetadata);
      const library = renderFigma(system, figma);
      library.project = { projectId: id, revision, build: record.system.build };
      return { review, prior, output: { css, library } };
    } catch {
      throw new RequestError(422, "Could not generate or verify this library. Published is unchanged.");
    }
  }

  function publish(record, { review, prior, output }, at) {
    if (review.blocked) throw new RequestError(422, "Resolve blocking checks before publishing.");
    const { projectId: id, revision } = record;
    const folder = prior ? join(prior.directory, "../..") : join("artifacts", randomUUID());
    try {
      publishFiles(join(directory, folder), record, output);
    } catch {
      throw new RequestError(503, "Could not write or verify the files. Published is unchanged.");
    }
    if (!prior) db.prepare("INSERT INTO publications VALUES (?, ?, ?, ?)").run(id, revision,
      join(folder, "published", String(revision)), at);
    db.prepare("INSERT INTO publication_events(projectId, revision, publishedAt) VALUES (?, ?, ?)").run(id, revision, at);
    db.prepare("UPDATE projects SET publishedRevision=? WHERE id=?").run(revision, id);
  }

  // Every mutation advances the shared version, including publication and policy edits.
  // A stale review cannot move Published, even after a return to the same revision.
  function command(id, action, input) {
    return transaction(() => {
      const current = get(id);
      checkBuild(current.draft.system);
      if (input?.projectId !== id || input.build !== current.draft.system.build) throw new RequestError(400, "Invalid project or build.");
      if (input.version !== current.version || input.baseRevision !== current.latestRevision ||
          current.draft.baseRevision !== current.latestRevision || input.publishedRevision !== current.publishedRevision) {
        throw new RequestError(409, "This project changed. Reload to review the latest version.");
      }
      const at = new Date().toISOString();
      if (action === "revisions") {
        append(current, input, at);
      } else {
        const record = select(id, input.revision);
        if (action === "restore") {
          engine.resolve(record.configuration);
          if (input.checkpoint) append(current, input.checkpoint, at);
          else if (current.changed && input.discard !== true) throw new RequestError(409, "Save or explicitly replace your draft first.");
          db.prepare("UPDATE drafts SET configuration=? WHERE projectId=?").run(JSON.stringify(record.configuration), id);
        } else if (action === "review" || action === "publish") {
          if (current.publishedRevision === record.revision) throw new RequestError(409, "Already published.");
          const prepared = prepare(current, record);
          if (action === "review") return prepared.review;
          publish(record, prepared, at);
        } else throw new RequestError(400, "Unknown history action.");
      }
      db.prepare("UPDATE drafts SET version=version+1 WHERE projectId=?").run(id);
      db.prepare("UPDATE projects SET updatedAt=? WHERE id=?").run(at, id);
      const project = get(id);
      return { project, publication: publication(project), history: history(id) };
    });
  }
  return { history, command, download };
}
