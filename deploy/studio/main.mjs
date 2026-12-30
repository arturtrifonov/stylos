import { readFileSync } from "node:fs";
import { join } from "node:path";
import { createEngine } from "../../packages/engine/src/index.mts";
import { openWorkspace } from "../../apps/studio/store.mjs";
import { studioServer } from "../../apps/studio/http.mjs";
import { connect } from "./pocket.mjs";
import { preflight, snapshot } from "./preflight.mjs";

const { definition, cssMetadata, figma, seed } = JSON.parse(readFileSync(new URL("./release.json", import.meta.url)));
const runtime = { definition, cssMetadata, figma, engine: createEngine(definition) };

export function openRelease(directory) {
  return openWorkspace(directory, runtime, () => seed);
}

export async function main([command = "serve", name]) {
  const data = process.env.STUDIO_DATA || "/data";
  if (command === "check") {
    console.log("Compatible projects:", preflight(data, runtime));
  } else if (command === "backup") {
    if (!/^[a-zA-Z0-9][\w-]{0,80}$/.test(name ?? "")) throw new Error("Supply a new snapshot name.");
    console.log("Verified snapshot:", name, await snapshot(data, join("/backups", name), runtime));
  } else if (command === "serve" || command === "init") {
    const authorize = command === "serve" ? await connect(process.env) : null;
    preflight(data, runtime, { fresh: command === "init" });
    const store = await openRelease(data);
    if (authorize) {
      const server = studioServer(store, authorize);
      server.on("close", store.close);
      for (const signal of ["SIGINT", "SIGTERM"]) process.once(signal, () => server.close());
      server.listen(8080, "0.0.0.0", () => console.log("Studio ready", definition.system.build));
    } else {
      store.close();
      console.log("Initialized projects:", preflight(data, runtime));
    }
  } else throw new Error("Unknown Studio command.");
}
