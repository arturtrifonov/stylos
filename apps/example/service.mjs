#!/usr/bin/env node
// Stands in for the service, which does not exist yet. It publishes the settings in
// revisions/ as the project "Example", in the form in which the service will publish them.
//
//   npm run service -w stylos-example          the last revision
//   npm run service -w stylos-example -- 1     the first one

import { readFileSync, readdirSync } from "node:fs";
import { createServer } from "node:http";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";

const REVISIONS = new URL("revisions/", import.meta.url);
const PORT = 4180;
/** Where the project answers, as in the service. */
export const PROJECT = "/projects/example.json";

/** A published revision. Its release is that of the package in this repository. */
export function published(number) {
  const { version } = createRequire(import.meta.url)("@stylos/ui/package.json");
  const settings = JSON.parse(readFileSync(new URL(`${number}.json`, REVISIONS), "utf8"));
  return { format: 1, id: "example", name: "Example", revision: number, stylos: version, settings };
}

export const last = () => Math.max(...readdirSync(REVISIONS).map((name) => Number.parseInt(name, 10)));

/** `revision` is asked at every request, so a test can publish another one. */
export const service = (revision) => createServer((request, answer) => {
  if (request.url !== PROJECT) return answer.writeHead(404).end();
  answer.writeHead(200, { "content-type": "application/json" }).end(JSON.stringify(revision()));
});

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const number = Number(process.argv[2] ?? last());
  service(() => published(number)).listen(PORT, "127.0.0.1", () => console.log(`Revision ${number} of the project: http://localhost:${PORT}${PROJECT}`));
}
