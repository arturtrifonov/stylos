// The same store, publication commands and HTTP routes as local Studio.
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { openStudio } from "../studio/local.mjs";
import { studioServer } from "../studio/http.mjs";
import { examples } from "./fixtures.mjs";

export async function exampleStudio() {
  const directory = mkdtempSync(join(tmpdir(), "stylos-example-"));
  const store = await openStudio(directory);
  const { id } = store.create({ name: "Example" });
  const { revisions } = await examples();
  function identity() {
    const project = store.get(id);
    return { projectId: id, version: project.version, build: project.draft.system.build,
      baseRevision: project.latestRevision, publishedRevision: project.publishedRevision };
  }
  function publish(number) {
    const { configuration, message } = revisions[number - 1];
    store.save(id, { ...identity(), configuration });
    store.command(id, "revisions", { ...identity(), title: message });
    store.command(id, "publish", { ...identity(), revision: number });
    return JSON.parse(store.download(id, number, "stylos.lock.json"));
  }
  return {
    id, store, publish, server: studioServer(store),
    close() { store.close(); rmSync(directory, { recursive: true, force: true }); },
  };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const app = await exampleStudio();
  for (const number of [1, 2, 3]) app.publish(number);
  app.server.listen(4180, "127.0.0.1", () => console.log("Open Example → Connect at http://127.0.0.1:4180/"));
  app.server.on("close", app.close);
  for (const signal of ["SIGINT", "SIGTERM"]) process.once(signal, () => app.server.close());
}
