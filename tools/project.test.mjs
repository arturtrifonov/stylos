import test from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { createHash } from "node:crypto";
import { runProject } from "./project.mjs";
import { editPalette } from "../apps/example/fixtures.mjs";

test("local commands reopen the saved project, publish only saved inputs and verify a repeat publication", async (t) => {
  const temp = mkdtempSync(path.join(tmpdir(), "stylos-project-"));
  t.after(() => rmSync(temp, { recursive: true, force: true }));
  const read = (dir, name) => JSON.parse(readFileSync(path.join(dir, name)));
  const source = path.join(temp, "source");
  const dir = path.join(temp, "copy");
  await runProject(["init", source]);
  await runProject(["save", source]);
  await assert.rejects(runProject(["copy", dir, source, "copy", "Copy"]), /no published/);
  await runProject(["publish", source]);
  await runProject(["copy", dir, source, "copy", "Copy"]);
  const draft = await runProject(["restore", source, "1"]);
  assert.equal(JSON.parse(readFileSync(draft)).baseRevision, 1);
  await runProject(["save", dir, "Start"]);
  const first = await runProject(["publish", dir]);
  const edited = read(dir, "draft.json");
  editPalette(edited.configuration);
  writeFileSync(path.join(dir, "draft.json"), JSON.stringify(edited));
  await runProject(["save", dir, "Change palette"]);
  await runProject(["restore", dir, "1"]);
  assert.equal(read(dir, "project.json").publishedRevision, 1);
  const target = await runProject(["publish", dir, "2"]);
  const record = read(target, "stylos.lock.json");
  assert.deepEqual(record.configuration, edited.configuration);
  assert.equal(read(target, "figma-library.json").project.revision, 2);
  assert.equal(read(dir, "draft.json").configuration.colors.palette["brick/700"], undefined);
  for (const [file, hash] of Object.entries(read(target, "manifest.json").sha256)) {
    assert.equal(createHash("sha256").update(readFileSync(path.join(target, file))).digest("hex"), hash);
  }
  assert.equal(await runProject(["publish", dir, "1"]), first);
  writeFileSync(path.join(target, "tokens.css"), "damaged");
  await assert.rejects(runProject(["publish", dir, "2"]), /differs/);
  assert.equal(read(dir, "project.json").publishedRevision, 1);
  writeFileSync(path.join(dir, "draft.json"), JSON.stringify(edited));
  await assert.rejects(runProject(["save", dir]), /stale/);
  assert.equal(read(dir, "project.json").latestRevision, 2);
});
