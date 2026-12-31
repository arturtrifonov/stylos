// Two installations, one disposable default project. Do not write to either checkout.
import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import { once } from "node:events";
import { cpSync, mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { promisify } from "node:util";
import { studioServer } from "../../apps/studio/http.mjs";
import { openStudio, root } from "../../apps/studio/local.mjs";

const read = file => readFileSync(file, "utf8");
const run = promisify(execFile);
const cli = join(root, "packages/ui/product/cli.mjs");
const vite = join(root, "node_modules/vite/bin/vite.js");
const build = join(root, "build");
mkdirSync(build, { recursive: true });
const folder = mkdtempSync(join(build, "studio-consumers-"));
const studio = join(folder, "apps/studio");
const example = join(folder, "apps/example");
const store = await openStudio(join(folder, "data"));
const server = studioServer(store);
const id = "stylos";
const lock = cwd => join(cwd, "stylos.lock.json");

function cssOf(cwd, page) {
  const dist = join(cwd, "dist");
  const styles = read(join(dist, page)).matchAll(/<link [^>]*rel="stylesheet"[^>]*href="([^"]+)"/g);
  return [...styles].map(([, file]) => read(join(dist, file))).join("\n");
}

async function compile(cwd) {
  const env = { ...process.env };
  delete env.STYLOS_TOKEN;
  delete env.STYLOS_PROJECT_URL;
  await run(process.execPath, [vite, "build"], { cwd, env });
}

function check(cwd, revision, hue, height) {
  assert.equal(read(lock(cwd)), store.download(id, revision, "stylos.lock.json").toString());
  const generated = read(join(cwd, "node_modules/.stylos/tokens.css"));
  assert.equal(generated.slice(generated.indexOf("\n") + 1), store.download(id, revision, "tokens.css").toString());
  const css = cssOf(cwd, "index.html");
  assert.ok(css.includes("--stylos-color-text-primary:var(--stylos-palette-light-" + hue + "-800)"));
  assert.ok(css.includes("--stylos-object-height-medium:" + height + "px"));
  if (cwd === studio) {
    assert.ok(!cssOf(cwd, "preview.html").includes("--stylos-color-text-primary:"), "editor tokens leaked into preview");
  }
}

try {
  // The editor imports the shared CSS renderer and colour conversions by relative paths.
  for (const name of ["tools", "packages"]) symlinkSync(join(root, name), join(folder, name), "junction");
  const files = ["assets/logo.svg", "apps/examples", "apps/studio/sample.mjs", "apps/studio/preview.html"];
  for (const app of ["studio", "example"]) {
    for (const file of ["index.html", "package.json", "src", "vite.config.js"]) files.push(join("apps", app, file));
  }
  for (const file of files) {
    cpSync(join(root, file), join(folder, file), { recursive: true });
  }
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  const address = `http://127.0.0.1:${server.address().port}/api/connect/stylos/`;
  const commands = [studio, example].map(cwd => {
    const { token } = store.connections.issue(id, { name: cwd === studio ? "Studio" : "Example" });
    return (...args) => run(process.execPath, [cli, ...args], { cwd,
      env: { ...process.env, STYLOS_TOKEN: token, STYLOS_PROJECT_URL: address } });
  });
  const [editor, product] = commands;
  await editor("init", address);
  await product("init", address);
  await compile(studio);
  await compile(example);
  const identity = () => {
    const project = store.get(id);
    return { projectId: id, build: project.draft.system.build, version: project.version,
      baseRevision: project.latestRevision, publishedRevision: project.publishedRevision };
  };
  const { configuration } = store.get(id).draft;
  configuration.scale.anchor = 46;
  configuration.colors.tones.primary = "green";
  store.save(id, { ...identity(), configuration });
  assert.equal(store.list()[0].swatches[3], configuration.colors.palette["green/700"].light);
  check(studio, 1, "indigo", 40);
  store.command(id, "revisions", { ...identity(), title: "Green and larger" });
  store.command(id, "publish", { ...identity(), revision: 2 });
  await compile(studio);
  check(studio, 1, "indigo", 40);
  check(example, 1, "indigo", 40);
  await product("pull");
  await compile(example);
  check(example, 2, "green", 46);
  check(studio, 1, "indigo", 40);
  await editor("pull");
  await compile(studio);
  check(studio, 2, "green", 46);
  check(example, 2, "green", 46);
  await product("pull", "--revision", "1");
  assert.equal(store.get(id).publishedRevision, 2);
  await new Promise(done => server.close(done));
  await compile(studio);
  await compile(example);
  check(studio, 2, "green", 46);
  check(example, 1, "indigo", 40);

  const saved = read(lock(studio));
  for (const [change, error] of [
    [record => { record.projectId = "other"; }, /Stylos project/],
    [record => { record.configuration.scale.sizes = ["medium"]; }, /Small and Medium/],
    [record => { record.system.build = "f".repeat(64); }, /matching build/],
  ]) {
    const record = JSON.parse(saved);
    change(record);
    writeFileSync(lock(studio), JSON.stringify(record));
    await assert.rejects(compile(studio), error);
  }
  console.log("Studio and Example adopted and rolled back Stylos independently. The preview has no editor tokens.");
} finally {
  if (server.listening) server.close();
  store.close();
  rmSync(folder, { recursive: true, force: true });
}
