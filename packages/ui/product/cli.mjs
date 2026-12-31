#!/usr/bin/env node
import { existsSync, unlinkSync } from "node:fs";
import { join } from "node:path";
import { isDeepStrictEqual } from "node:util";
import { systemOf } from "../dist/generator/tools/lib/system.mjs";
import { REVISION_FORMAT } from "../dist/generator/tools/lib/revision.mjs";
import { ADDRESS_FILE, GENERATOR, ProjectError, REVISION_FILE, hasRevision, readAddress, readRevision, resolved } from "./project.mjs";
import { compare } from "./cli/compare.mjs";
import { credential, destination, discover, replace, verified } from "./cli/connect.mjs";

const USAGE = `npx stylos init <Connect URL>      connect in the product root or replace its token
npx stylos status [--json]         compare the installed revision with Published
npx stylos pull [--revision N]     adopt Published or a numbered publication`;

const [command, ...args] = process.argv.slice(2);
const json = command === "status" && args.includes("--json");
const init = command === "init";
const installedSystem = systemOf(GENERATOR);
const matches = system => system?.version === installedSystem.version && system.build === installedSystem.build;
const report = { installedSystem };
const describe = system => `${system.version} build ${system.build}`;

function connection() {
  const cwd = process.cwd();
  if (init && !existsSync(join(cwd, "package.json"))) throw new ProjectError("Run init in the directory with package.json.");
  const known = !init || existsSync(join(cwd, ADDRESS_FILE)) ? readAddress(cwd) : null;
  if (!init && !known) throw new ProjectError("Connect the product first with npx stylos init <Connect URL>.");
  const target = destination(init ? args[0] : known.address);
  if (known && (known.projectId !== target.projectId || destination(known.address).address !== target.address)) {
    throw new ProjectError("Different project. Check stylos.json and the Connect URL.");
  }
  return { ...target, directory: known?.directory ?? cwd, known };
}

async function run() {
  if (["help", "--help", "-h"].includes(command)) return USAGE;
  const numbered = command === "pull" && args.length === 2 && args[0] === "--revision" &&
    /^[1-9]\d*$/.test(args[1]) && Number.isSafeInteger(Number(args[1]));
  const valid = init && args.length === 1 ||
    command === "status" && (!args.length || (json && args.length === 1)) ||
    command === "pull" && (!args.length || numbered);
  if (!valid) throw new ProjectError(USAGE);

  const target = connection();
  const { directory, address, projectId, known } = target;
  const linked = hasRevision(directory);
  const before = linked ? readRevision(directory) : null;
  if (linked && (!known || before?.format !== REVISION_FORMAT || before.projectId !== projectId)) {
    throw new ProjectError("The existing lock is not linked to this project. Check both Stylos files.");
  }
  Object.assign(report, { projectId, installed: before?.revision ?? null, lockedSystem: before?.system ?? null });
  const { token, save } = await credential(target, init);
  const manifest = await discover(target, token, numbered ? Number(args[1]) : undefined);
  const { revision, system } = manifest;
  Object.assign(report, { published: revision, requiredSystem: system, compatible: matches(system) });
  if (!report.compatible) {
    throw new ProjectError(`${projectId} (installed ${before ? "r" + before.revision : "none"}) r${revision} requires Stylos ${describe(system)}. Installed ${describe(installedSystem)}. Install the matching @stylos/ui or select a compatible revision.`);
  }
  const { record, bytes } = await verified(address, token, manifest);
  const same = before?.revision === revision;
  if (same && !isDeepStrictEqual(before, record)) {
    throw new ProjectError(`The contents of ${projectId} revision ${revision} changed. Check the lock and publication.`);
  }
  if (before && matches(before.system) && !same) resolved(before, REVISION_FILE);
  const changes = !before || same ? [] : matches(before.system) ? compare(before, record) : ["The previous lock requires a different build."];
  const summary = changes.map(line => "  " + line);
  if (command === "status") {
    Object.assign(report, { current: same, changes, lockCompatible: before ? matches(before.system) : null });
    return [`${projectId} · Installed ${before ? "r" + before.revision : "none"} · Published r${revision}`,
      `@stylos/ui ${describe(installedSystem)} matches Published.`, ...summary].join("\n");
  }

  save?.();
  if (init && before) return `${projectId} connected. Kept r${before.revision}. Published r${revision}. Run npx stylos status to compare.`;
  if (same) return `${projectId} r${revision} is already installed.`;
  const config = join(directory, ADDRESS_FILE);
  if (!known) replace(config, JSON.stringify({ project: address, projectId }, null, 2) + "\n");
  try { replace(join(directory, REVISION_FILE), bytes); }
  catch (error) { if (!known) unlinkSync(config); throw error; }
  if (init) return `${projectId} r${revision} connected. Commit stylos.json and stylos.lock.json.
Add stylos() from "@stylos/ui/vite" to Vite plugins and import "@stylos/ui/tokens.css" once.`;
  return [`${projectId} ${before ? "r" + before.revision + " → " : ""}r${revision} installed.`, ...summary].join("\n");
}

try {
  const message = await run();
  console.log(json ? JSON.stringify({ ok: true, ...report }) : message);
} catch (error) {
  const message = error instanceof ProjectError ? error.message : "Could not read or write Stylos files. Check permissions and retry.";
  if (json) console.log(JSON.stringify({ ok: false, ...report, error: message }));
  else console.error(message);
  process.exitCode = 1;
}
