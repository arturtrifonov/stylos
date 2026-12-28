#!/usr/bin/env node
// Local, single-writer storage for the Studio model. Only draft.json is editable.
// The publication pointer moves after all the files for that revision exist.
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { analyzeProject, contrastWarnings, setContrastPolicy, copyProject, defaultProject, migrateDraft, openProject, publishRevision, publishedRevision, restoreRevision, saveRevision } from "./lib/project.mjs";
import { resolveRevision } from "./lib/revision.mjs";

const root = fileURLToPath(new URL("../", import.meta.url));
const usage = `npm run project -- init <directory>
npm run project -- copy <directory> <source-directory> <id> <name>
npm run project -- migrate <directory> [Family=inherit|scale|round ...]
npm run project -- save <directory> [message]
npm run project -- restore <directory> <revision>
npm run project -- contrast <directory> <aa> <aaa>  (off, warn or block)
npm run project -- analyze <directory> [revision] [baseline]
npm run project -- publish <directory> [revision]`;
const json = (value) => JSON.stringify(value, null, 2) + "\n";
const read = (file) => JSON.parse(readFileSync(file, "utf8"));
const load = (directory) => openProject(read(path.join(directory, "project.json")));

function update(file, value) {
  const temp = `${file}.${process.pid}.tmp`;
  writeFileSync(temp, json(value), { flag: "wx" });
  renameSync(temp, file);
}

export function publishFiles(directory, record, output) {
  const { projectId, revision, system } = record;
  const files = {
    "stylos.lock.json": json(record),
    "tokens.css": output.css,
    "figma-library.json": json(output.library),
  };
  const sha256 = Object.fromEntries(Object.entries(files).map(([name, text]) =>
    [name, createHash("sha256").update(text).digest("hex")]));
  files["manifest.json"] = json({ projectId, revision, system, version: record.version, libraryVersion: output.library.version, sha256 });
  const target = path.join(directory, "published", String(revision));
  if (!existsSync(target)) {
    mkdirSync(path.dirname(target), { recursive: true });
    const temp = mkdtempSync(target + ".");
    for (const [file, text] of Object.entries(files)) writeFileSync(path.join(temp, file), text);
    renameSync(temp, target);
  }
  // Verify new output and existing publications against the same bytes and manifest.
  for (const [file, text] of Object.entries(files)) {
    if (readFileSync(path.join(target, file), "utf8") !== text) throw new Error(`Publication differs at ${target}/${file}.`);
  }
  return target;
}

export async function runProject([command, directory, ...args], notify = () => {}) {
  if (!directory) throw new Error(usage);
  const state = path.join(directory, "project.json");
  const draftFile = path.join(directory, "draft.json");
  const store = ({ draft, ...project }) => {
    update(state, project);
    if (draft) update(draftFile, draft);
  };
  if ((command === "init" && !args.length) || (command === "copy" && args.length === 3)) {
    const [source, id, name] = args;
    const original = source === undefined ? null : load(source);
    if (original) resolveRevision(root, publishedRevision(original));
    const project = original ? copyProject(original, { id, name }) : defaultProject(root);
    mkdirSync(path.dirname(directory), { recursive: true });
    mkdirSync(directory);
    store(project);
    return draftFile;
  }
  if (command === "migrate") {
    const choices = {};
    for (const arg of args) {
      const match = /^(Button|Input)=(inherit|scale|round)$/.exec(arg);
      if (!match || Object.hasOwn(choices, match[1])) throw new Error(usage);
      choices[match[1]] = match[2];
    }
    const { draft, report } = migrateDraft(root, { ...load(directory), draft: read(draftFile) }, choices);
    update(draftFile, draft);
    const warning = report.assumedInherited ? " Version 1 cannot distinguish matching overrides from defaults." : "";
    return `Migrated the draft only.${warning} Review before saving.\n${json(report)}`;
  }
  if (command === "save" && args.length <= 1) {
    const project = saveRevision(root, { ...load(directory), draft: read(draftFile) }, args[0]);
    store(project);
    return `Saved ${project.id} revision ${project.latestRevision}.`;
  }
  if (command === "restore" && args.length === 1) {
    store(restoreRevision(load(directory), Number(args[0])));
    return draftFile;
  }
  if (command === "contrast" && args.length === 2) {
    const [aa, aaa] = args;
    store(setContrastPolicy(load(directory), { aa, aaa }));
    return `Contrast policy saved. AA ${aa}, AAA ${aaa}.`;
  }
  if (command === "analyze" && args.length <= 2) {
    const project = load(directory);
    if (!args.length) project.draft = read(draftFile);
    return JSON.stringify(analyzeProject(root, project, ...args.map(Number)));
  }
  if (command === "publish" && args.length <= 1) {
    const { project, output } = await publishRevision(root, load(directory), args.length ? Number(args[0]) : undefined);
    const target = publishFiles(directory, publishedRevision(project), output);
    store(project);
    const warning = contrastWarnings(output.contrast);
    if (warning) notify(`Warning. ${warning} Run npm run project -- analyze "${directory}" ${project.publishedRevision} for details.`);
    return target;
  }
  throw new Error(usage);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  try {
    console.log(await runProject(process.argv.slice(2), console.warn));
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}
