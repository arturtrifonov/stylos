import { execFile } from "node:child_process";
import { cpSync, mkdirSync, readFileSync, readdirSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { promisify } from "node:util";
import { build } from "vite";
import { packProduct } from "./pack-product.mjs";

const root = path.resolve(fileURLToPath(new URL("..", import.meta.url)));
const HERE = ["node_modules", "dist", "stylos.json", "stylos.lock.json"];

/** Everything that the build of the product made, by the name of the file. */
export async function buildProduct(directory) {
  await build({ root: directory, logLevel: "warn" });
  const dist = path.join(directory, "dist");
  const files = readdirSync(dist, { recursive: true, withFileTypes: true }).filter((entry) => entry.isFile());
  return new Map(files.map((entry) => path.join(entry.parentPath, entry.name)).sort()
    .map((file) => [path.relative(dist, file), readFileSync(file)]));
}

// Keep the trial product outside the workspace package. Run its own installed CLI.
export async function installProduct(directory) {
  cpSync(path.join(root, "apps/example"), directory, { recursive: true, filter: (file) => !HERE.includes(path.relative(path.join(root, "apps/example"), file)) });
  const installed = path.join(directory, "node_modules/@stylos/ui");
  const { archive, bin } = packProduct();
  mkdirSync(installed, { recursive: true });
  await promisify(execFile)("tar", ["-xzf", archive, "-C", installed, "--strip-components=1"]);
  return async (address, token, ...words) => (await promisify(execFile)(process.execPath, [path.join(installed, bin.stylos), ...words], {
    cwd: directory, env: { ...process.env, STYLOS_TOKEN: token, STYLOS_PROJECT_URL: address },
  })).stdout.trim();
}
