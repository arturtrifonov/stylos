import { createHash, randomUUID } from "node:crypto";
import { existsSync, lstatSync, mkdirSync, readFileSync, renameSync, unlinkSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { join, relative, isAbsolute, sep } from "node:path";
import { createInterface } from "node:readline/promises";
import { Writable } from "node:stream";
import { ProjectError, REVISION_FILE, resolved } from "../project.mjs";
import { supportedRevision } from "../../dist/generator/tools/lib/revision.mjs";

const digest = bytes => createHash("sha256").update(bytes).digest("hex");

export function destination(address) {
  const url = URL.canParse(address) && new URL(address);
  const local = url && ["127.0.0.1", "localhost"].includes(url.hostname);
  const match = url && /^\/(?:app\/)?api\/connect\/([a-z0-9-]+)\/?$/.exec(url.pathname);
  if (!match || url.href !== url.origin + url.pathname ||
      !(url.protocol === "https:" || (local && url.protocol === "http:"))) {
    throw new ProjectError("Use the HTTPS project URL from Studio Connect (HTTP only for local Studio).");
  }
  return { address: url.href.endsWith("/") ? url.href : url.href + "/", projectId: match[1] };
}

export function replace(file, bytes) {
  const temporary = file + "." + randomUUID() + ".tmp";
  writeFileSync(temporary, bytes, { flag: "wx", mode: 0o600 });
  try { renameSync(temporary, file); }
  catch (error) { unlinkSync(temporary); throw error; }
}

async function prompt() {
  if (!process.stdin.isTTY) throw new ProjectError("Run init in a terminal or set STYLOS_TOKEN.");
  const output = new Writable({ write(chunk, encoding, done) { done(); } });
  const reader = createInterface({ input: process.stdin, output, terminal: true });
  process.stderr.write("Studio token (hidden): ");
  reader.on("SIGINT", () => reader.close());
  try { return (await reader.question("")).trim(); }
  finally { reader.close(); process.stderr.write("\n"); }
}

// An untrusted checkout must not be able to redirect a stored or CI token.
export async function credential({ address, directory }, init) {
  const folder = join(homedir(), ".stylos");
  const file = join(folder, digest(address) + ".token");
  const inside = relative(directory, folder);
  let token = process.env.STYLOS_TOKEN;
  let save;
  if (token !== undefined) {
    const trusted = process.env.STYLOS_PROJECT_URL;
    if (trusted ? destination(trusted).address !== address : !init && !address.startsWith("https://stylos.arturtrifonov.com/app/api/connect/")) {
      throw new ProjectError("Set STYLOS_PROJECT_URL to the trusted Connect URL for this token.");
    }
  } else if (!isAbsolute(inside) && inside !== ".." && !inside.startsWith(".." + sep)) {
    throw new ProjectError("Keep ~/.stylos outside the product. Use an environment token here.");
  } else if (init) {
    token = await prompt();
    save = () => {
      mkdirSync(folder, { recursive: true, mode: 0o700 });
      const stat = lstatSync(folder);
      if (!stat.isDirectory() || (process.platform !== "win32" && (stat.mode & 0o077))) {
        throw new ProjectError("Use a private ~/.stylos directory (mode 0700).");
      }
      replace(file, token);
    };
  } else {
    if (!existsSync(file)) throw new ProjectError("No token for this project. Run npx stylos init with the Connect URL.");
    const stat = lstatSync(file);
    if (!lstatSync(folder).isDirectory() || !stat.isFile() || (process.platform !== "win32" && (stat.mode & 0o077))) {
      throw new ProjectError("Use a private token file. Run init with a new project token.");
    }
    token = readFileSync(file, "utf8");
  }
  if (!/^stylos_[A-Za-z0-9_-]{43}$/.test(token)) throw new ProjectError("Use a valid token from Studio Connect.");
  return { token, save };
}

async function download(url, token) {
  let response;
  try {
    response = await fetch(url, {
      headers: { authorization: "Bearer " + token }, redirect: "manual", signal: AbortSignal.timeout(20_000),
    });
    if (response.status === 200) {
      const bytes = Buffer.from(await response.arrayBuffer());
      if (bytes.includes(token)) throw new ProjectError("The response contained the access token. Revoke it in Studio.");
      return bytes;
    }
    await response.body?.cancel();
  } catch (error) {
    if (error instanceof ProjectError) throw error;
    throw new ProjectError("Studio does not answer. Check the connection and try again.");
  }
  if ([401, 403].includes(response.status)) throw new ProjectError("Studio refused the token. Run init with a new project token.");
  if (response.status === 404) throw new ProjectError("No such publication. Check the project and revision.");
  throw new ProjectError(`Studio returned HTTP ${response.status}. Check the Connect URL and publication.`);
}

function parse(bytes) {
  try { return JSON.parse(bytes.toString("utf8")); }
  catch { throw new ProjectError("Studio returned invalid JSON."); }
}

export async function discover({ address, projectId }, token, number) {
  const manifest = parse(await download(address + (number ? number + "/" : "") + "manifest.json", token));
  if (manifest?.projectId !== projectId || !Number.isSafeInteger(manifest.revision) || manifest.revision < 1 ||
      (number && manifest.revision !== number) || !supportedRevision(manifest.version) ||
      typeof manifest.system?.version !== "string" || !/^[a-f0-9]{64}$/.test(manifest.system.build) ||
      ![REVISION_FILE, "tokens.css"].every(name => /^[a-f0-9]{64}$/.test(manifest.sha256?.[name]))) {
    throw new ProjectError("Unexpected project, revision or format in the publication manifest.");
  }
  return manifest;
}

export async function verified(address, token, manifest) {
  const { revision, projectId, version, system, sha256 } = manifest;
  const bytes = await download(address + revision + "/" + REVISION_FILE, token);
  if (digest(bytes) !== sha256[REVISION_FILE]) throw new ProjectError("Lock checksum differs from the publication.");
  const record = parse(bytes);
  if (record?.projectId !== projectId || record.revision !== revision || record.version !== version ||
      record.system?.version !== system.version || record.system.build !== system.build) {
    throw new ProjectError("Lock identity differs from the publication.");
  }
  const { css } = resolved(record, REVISION_FILE);
  if (digest(css) !== sha256["tokens.css"]) throw new ProjectError("Generated CSS differs from the publication.");
  return { record, bytes };
}
