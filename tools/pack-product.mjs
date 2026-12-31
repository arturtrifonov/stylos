// Pack the same built package root as ui-package, without publishing it.
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { packageUi } from "./package-ui-branch.mjs";
import { systemOf } from "./lib/system.mjs";

const root = fileURLToPath(new URL("../", import.meta.url));

export function packProduct() {
  const folder = join(root, "build/ui-package");
  const { version, bin } = packageUi(root, folder);
  const { stylosBuild } = JSON.parse(readFileSync(join(folder, "dist/generator/package.json")));
  const system = systemOf(root);
  if (system.build !== stylosBuild || system.version !== version) throw new Error("Run npm run ui:build to refresh the generator.");
  const name = execFileSync("npm", ["pack", "--ignore-scripts", "--silent", "--pack-destination", ".."], { cwd: folder, encoding: "utf8" }).trim();
  const archive = join(root, "build", name);
  console.log(`@stylos/ui ${version} build ${stylosBuild}\n${archive}`);
  return { archive, bin };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) packProduct();
