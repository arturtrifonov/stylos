#!/usr/bin/env node
// Serve a selected example publication. The release and build come from the
// saved revision, never from the consumer or the time of the request.
import { createServer } from "node:http";
import { fileURLToPath } from "node:url";
import { publishRevision, publishedRevision } from "../../tools/lib/project.mjs";
import { examples } from "./fixtures.mjs";

const PORT = 4180;
export const PROJECT = "/projects/example.json";
const root = fileURLToPath(new URL("../../", import.meta.url));

export async function published(number) {
  const project = await examples();
  const result = await publishRevision(root, project, number);
  return publishedRevision(result.project);
}

export const service = (revision) => createServer((request, answer) => {
  if (request.url !== PROJECT) return answer.writeHead(404).end();
  answer.writeHead(200, { "content-type": "application/json" }).end(JSON.stringify(revision()));
});

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const record = await published(process.argv[2] ? Number(process.argv[2]) : undefined);
  service(() => record).listen(PORT, "127.0.0.1", () => console.log(`Revision ${record.revision} of the project: http://localhost:${PORT}${PROJECT}`));
}
