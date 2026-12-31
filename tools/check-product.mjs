#!/usr/bin/env node
// Builds the trial product (apps/example) as a product that installed the package, and not as
// a part of this repository:
//
//   1. the package is laid out as it is delivered, and the product is connected to a project;
//   2. the service is stopped, and the product still builds, twice to the same files;
//   3. the project publishes another revision, and one `stylos pull` brings it.
//
//   npm run product:check          (after `npm run ui:build`)

import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import { cpSync, mkdirSync, readFileSync, readdirSync, rmSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { promisify } from "node:util";
import { build } from "vite";

import { exampleStudio } from "../apps/example/service.mjs";
import { resolveRevision } from "./lib/revision.mjs";
import { packProduct } from "./pack-product.mjs";

const root = path.resolve(fileURLToPath(new URL("..", import.meta.url)));
const PRODUCT = path.join(root, "build/product");
const HERE = ["node_modules", "dist", "stylos.json", "stylos.lock.json"];

/** Everything that the build of the product made, by the name of the file. */
async function built() {
  await build({ root: PRODUCT, logLevel: "warn" });
  const dist = path.join(PRODUCT, "dist");
  const files = readdirSync(dist, { recursive: true, withFileTypes: true }).filter((entry) => entry.isFile());
  return new Map(files.map((entry) => path.join(entry.parentPath, entry.name)).sort()
    .map((file) => [path.relative(dist, file), readFileSync(file)]));
}

/** The values of these rows in the styles, by the first time that each stands there. */
const rows = (css, names) => names.map((name) => css.match(new RegExp(`${name}:\\s*([^;}]+)`))?.[1]);
const ROWS = ["--stylos-object-height-medium", "--stylos-object-icon-medium", "--stylos-color-background-primary", "--stylos-color-background-danger"];

rmSync(PRODUCT, { recursive: true, force: true });
cpSync(path.join(root, "apps/example"), PRODUCT, { recursive: true, filter: (file) => !HERE.includes(path.relative(path.join(root, "apps/example"), file)) });
const installed = path.join(PRODUCT, "node_modules/@stylos/ui");
const { archive, bin } = packProduct();
mkdirSync(installed, { recursive: true });
await promisify(execFile)("tar", ["-xzf", archive, "-C", installed, "--strip-components=1"]);
const app = await exampleStudio();
const { server, store, id } = app;
const { connection, token } = store.connections.issue(id, { name: "Website" });
const start = port => new Promise((ready, fail) => server.once("error", fail).listen(port, "127.0.0.1", ready));
const stop = () => new Promise(done => server.close(done));
const records = [];
const builds = [];
const lock = () => readFileSync(path.join(PRODUCT, "stylos.lock.json"));

try {
  await start(0);
  const { port } = server.address();
  const address = `http://127.0.0.1:${port}/api/connect/${id}/`;
  const stylos = async (...words) => (await promisify(execFile)(process.execPath, [path.join(installed, bin.stylos), ...words], {
    cwd: PRODUCT, env: { ...process.env, STYLOS_TOKEN: token, STYLOS_PROJECT_URL: address },
  })).stdout.trim();

  for (const number of [1, 2, 3]) {
    const record = app.publish(number);
    records.push(record);
    if (number === 1) {
      assert.equal(readFileSync(path.join(installed, "dist/tokens.css"), "utf8"), resolveRevision(root, record).css);
      console.log(await stylos("init", address));
    } else {
      const before = lock();
      const status = JSON.parse(await stylos("status", "--json"));
      assert.deepEqual([status.installed, status.published, status.compatible], [number - 1, number, true]);
      assert.deepEqual(lock(), before);
      console.log(await stylos("pull"));
    }
    assert.deepEqual(lock(), store.download(id, number, "stylos.lock.json"));
    await stop();
    await assert.rejects(stylos("pull"), /does not answer/);
    builds.push(await built());
    if (number === 1) assert.deepEqual(builds[0], await built(), "two builds of one revision differ");
    await start(port);
  }

  await stylos("pull", "--revision", "1");
  assert.deepEqual(lock(), store.download(id, 1, "stylos.lock.json"));
  store.connections.revoke(id, connection.id);
  await assert.rejects(stylos("pull"), /refused the token/);
  assert.deepEqual(lock(), store.download(id, 1, "stylos.lock.json"));
} finally {
  if (server.listening) await stop();
  app.close();
}
const [first, second, third] = builds;
assert.deepEqual(first, await built(), "rollback restores the original product offline");
assert.notDeepEqual(second, third, "the palette edit must reach the built page");

for (const [files, revision] of [[first, 1], [second, 2], [third, 3]]) {
  const css = [...files].filter(([name]) => name.endsWith(".css")).map(([, text]) => text).join("\n");
  const input = records[revision - 1];
  const expected = rows(resolveRevision(root, input).css, ROWS);
  if (revision === 3) {
    for (const hue of ["brick", "teal"]) {
      assert.equal(rows(css, [`--stylos-palette-dark-${hue}-700`])[0], input.configuration.colors.palette[`${hue}/700`].dark);
    }
    assert.ok(css.includes("--stylos-color-surface-bold-danger-default:var(--stylos-palette-dark-brick-700)"));
  }
  assert.ok(expected.every(Boolean), `no such rows: ${ROWS}`);
  assert.deepEqual(rows(css, ROWS), expected, `the styles of revision ${revision}`);
}
console.log("\nOK: the product builds without the service, and one command brings a new revision.");
