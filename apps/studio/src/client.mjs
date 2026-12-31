import { createEngine } from "@stylos/engine";
import { renderProjectCss } from "../../../tools/lib/css-output.mjs";
import { equal, session } from "./session.mjs";

export async function request(path, method = "GET", data) {
  const response = await fetch("./api/" + path, { method, signal: AbortSignal.timeout(15000),
    headers: method === "GET" ? {} : { "Content-Type": "application/json", "X-Studio-Write": "1" },
    body: JSON.stringify(data) });
  const result = await response.json();
  if (!response.ok) throw Object.assign(new Error(result.message), { status: response.status, current: result.current });
  return result;
}

let database;
function connect() {
  database ??= new Promise((resolve, reject) => {
    const open = indexedDB.open("stylos-studio", 1);
    open.onupgradeneeded = () => open.result.createObjectStore("recovery", { keyPath: "key" });
    open.onsuccess = () => resolve(open.result);
    open.onerror = () => reject(open.error);
  });
  return database;
}
async function transaction(mode, action) {
  const db = await connect();
  return new Promise((resolve, reject) => {
    const tx = db.transaction("recovery", mode);
    const op = action(tx.objectStore("recovery"));
    tx.oncomplete = () => resolve(op.result);
    tx.onabort = () => reject(tx.error);
  });
}

export function backup(key, value) {
  return transaction("readwrite", store => value
    ? store.put({ key, ...value, time: Date.now() })
    : store.delete(key));
}

// A transient record in another live tab is not a crashed session. The lock
// is scoped to this page, so other tabs can still edit the same project.
const owner = "studio:" + crypto.randomUUID();
if (navigator.locks) {
  navigator.locks.request(owner, () => new Promise(resolve => {
    window.addEventListener("pagehide", () => resolve(), { once: true });
  })).catch(() => {});
}

export async function recoveries(project) {
  const rows = await transaction("readonly", store => store.getAll());
  const active = await navigator.locks?.query().catch(() => null);
  const copies = [];
  for (const row of rows) {
    if (row.projectId !== project.id || active?.held.some(lock => lock.name === row.owner)) continue;
    if (equal(row.configuration, project.draft.configuration) && equal(row.contrast ?? project.contrast, project.contrast)) await backup(row.key, null);
    else copies.push(row);
  }
  return copies.sort((a, b) => b.time - a.time);
}

export async function runtime() {
  const { definition, cssMetadata, hosted } = await request("system");
  const engine = createEngine(definition);
  const cache = new WeakMap();
  function resolve(config) {
    if (!cache.has(config)) {
      const system = engine.resolve(config);
      cache.set(config, { system, css: renderProjectCss(system, cssMetadata) });
    }
    return cache.get(config);
  }
  return {
    definition, engine, resolve, hosted,
    open(project) {
      if (project.draft.system.build !== definition.system.build) {
        throw new Error("Open this project with its original Stylos build. Its settings are unchanged.");
      }
      resolve(project.draft.configuration);
      return session(project, {
        key: crypto.randomUUID(), backup: (key, value) => backup(key, value && { ...value, owner }), validate: resolve,
        write: data => request("projects/" + project.id + "/draft", "PUT", data),
      });
    },
  };
}
