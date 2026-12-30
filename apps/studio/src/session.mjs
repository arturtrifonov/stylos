// The last server acknowledgement, committed local edits and the temporary
// value under a pointer can all be different. Only committed edits enter undo.
export const equal = (a, b) => a === b || JSON.stringify(a) === JSON.stringify(b);

export function session(project, { write, backup, validate, key, delay = 300 }) {
  const listeners = new Set();
  const undo = [], redo = [];
  let server = project;
  const stateOf = project => ({ configuration: project.draft.configuration, contrast: project.contrast });
  let local = stateOf(server);
  let candidate, previewError, timer, error, conflict, saving = false, backupFailed = false;
  let recoveryBase;
  let journal = Promise.resolve();
  const dirty = () => !equal(stateOf(server), local);
  function snapshot() {
    return {
      project: server, contrast: local.contrast, configuration: candidate ?? local.configuration, previewError, error, conflict, backupFailed,
      canUndo: !!undo.length, canRedo: !!redo.length, pending: saving || dirty() || !!conflict || !!error,
      status: conflict ? "Conflict" : error ? error.status ? "Save failed" : "Offline"
        : saving ? "Saving" : candidate ? "Editing" : dirty() ? "Unsaved" : "Saved",
    };
  }
  function notify() {
    const value = snapshot();
    for (const listener of listeners) listener(value);
  }
  function record() {
    const { id, version, draft } = server;
    return { projectId: id, version, baseRevision: draft.baseRevision, ...recoveryBase,
      build: draft.system.build, ...local };
  }
  function persist() {
    // Every tab owns its own record. A late response cannot remove a newer edit.
    const value = saving || dirty() || conflict || error ? record() : null;
    journal = journal.then(() => backup(key, value)).then(() => {
      if (backupFailed) { backupFailed = false; notify(); }
    }, () => { backupFailed = true; notify(); });
  }
  function schedule() {
    clearTimeout(timer);
    persist();
    if (!saving && !error && !conflict && dirty()) timer = setTimeout(flush, delay);
    notify();
  }
  async function flush() {
    clearTimeout(timer);
    if (saving || conflict || (!dirty() && !error)) return;
    saving = true;
    error = null;
    const sent = record();
    notify();
    try {
      await journal;
      server = await write(sent);
    } catch (reason) {
      if (reason.current) {
        if (equal(stateOf(reason.current), local)) server = reason.current;
        else {
          conflict = reason.current;
          if (candidate) {
            local = { ...local, configuration: candidate };
            candidate = undefined;
          }
        }
      } else error = reason;
    } finally {
      saving = false;
      schedule();
    }
  }
  function commit(value) {
    candidate = previewError = undefined;
    if (equal(value, local)) return notify();
    validate(value.configuration);
    undo.push(local);
    if (undo.length > 100) undo.shift();
    redo.length = 0;
    local = value;
    schedule();
  }
  function move(from, to) {
    if (!from.length || conflict) return;
    candidate = previewError = undefined;
    to.push(local);
    local = from.pop();
    schedule();
  }
  return {
    subscribe(fn) {
      listeners.add(fn);
      fn(snapshot());
      return () => listeners.delete(fn);
    },
    snapshot, flush,
    acknowledge(project, restored) {
      if (snapshot().pending || candidate || project.id !== server.id || project.version !== server.version + 1) {
        throw new Error("Project changed. Reload before continuing.");
      }
      server = project;
      local = stateOf(project);
      if (restored) undo.length = redo.length = 0;
      previewError = undefined;
      notify();
    },
    preview(update, value) {
      if (conflict) return;
      previewError = undefined;
      let next;
      try {
        next = update(local.configuration, value);
        if (next !== local.configuration) validate(next);
      } catch (reason) {
        previewError = reason.message;
        return notify();
      }
      candidate = next === local.configuration ? undefined : next;
      notify();
    },
    finish() {
      if (previewError) {
        candidate = undefined;
        return notify();
      }
      if (candidate) commit({ ...local, configuration: candidate });
    },
    policy(contrast) {
      if (!conflict) commit({ ...local, contrast });
    },
    cancel() { candidate = previewError = undefined; notify(); },
    undo() { move(undo, redo); },
    redo() { move(redo, undo); },
    async recover(saved) {
      if (saving || conflict || dirty()) return;
      if (saved.projectId !== server.id || saved.build !== server.draft.system.build) {
        throw new Error("This recovery copy requires a different project or build.");
      }
      const recovered = { configuration: saved.configuration, contrast: saved.contrast ?? server.contrast };
      if (!equal(recovered, local)) {
        validate(saved.configuration);
        if (saved.version !== server.version || saved.baseRevision !== server.draft.baseRevision) {
          conflict = server;
          // A reload before the decision must not silently rebase the local copy.
          recoveryBase = { version: saved.version, baseRevision: saved.baseRevision };
        }
        commit(recovered);
        await journal;
        if (backupFailed) return;
      }
      await backup(saved.key, null);
    },
    resolve(useLocal) {
      if (!conflict) return;
      server = conflict;
      conflict = undefined;
      recoveryBase = undefined;
      undo.length = redo.length = 0;
      if (useLocal) undo.push(stateOf(server));
      else local = stateOf(server);
      schedule();
    },
  };
}
