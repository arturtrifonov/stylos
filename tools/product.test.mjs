import test from "node:test";
import assert from "node:assert/strict";

import { execFile } from "node:child_process";
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { createServer } from "node:http";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

import { examples } from "../apps/example/fixtures.mjs";
import { generateRevision } from "./lib/generator.mjs";
import { buildGenerator } from "./build-ui-generator.mjs";
import { createHash } from "node:crypto";
import { systemOf } from "./lib/system.mjs";
import { resolveRevision } from "./lib/revision.mjs";

const root = path.resolve(fileURLToPath(new URL("..", import.meta.url)));
const { version } = JSON.parse(readFileSync(path.join(root, "package.json"), "utf8"));
/** The package as a product has it: away from this repository, with nothing but its own files. */
const place = mkdtempSync(path.join(tmpdir(), "stylos-package-"));
const installed = path.join(place, "node_modules/@stylos/ui");
buildGenerator(root, path.join(installed, "dist/generator"));
for (const name of ["product", "package.json"]) cpSync(path.join(root, "packages/ui", name), path.join(installed, name), { recursive: true });
const { stylos } = await import(pathToFileURL(path.join(installed, "product/vite.mjs")));

const { revisions } = await examples();
const [first, second] = revisions;
const token = "stylos_" + "x".repeat(43);
const hash = text => createHash("sha256").update(text).digest("hex");
const requests = [];
let answer, status, alter, corrupt;
const server = createServer((request, response) => {
  requests.push(request.url);
  if (request.headers.authorization !== "Bearer " + token) return response.writeHead(401).end();
  if (status) return response.writeHead(status, { Location: "/stolen" }).end(token);
  const bytes = JSON.stringify(answer, null, 2) + "\n";
  if (request.url.endsWith("/manifest.json")) {
    const { projectId, revision, system, version } = answer;
    let css;
    try { css = resolveRevision(root, answer).css; } catch { css = ""; }
    const manifest = { projectId, revision, system: { ...system }, version, libraryVersion: 2,
      sha256: { "stylos.lock.json": hash(bytes), "tokens.css": hash(css) } };
    alter?.(manifest);
    return response.end(JSON.stringify(manifest));
  }
  response.end(corrupt ? bytes + " " : bytes);
});
await new Promise(ready => server.listen(0, "127.0.0.1", ready));
const address = `http://127.0.0.1:${server.address().port}/api/connect/example/`;
test.beforeEach(() => {
  requests.length = 0;
  answer = first;
  status = alter = corrupt = undefined;
});
test.after(() => {
  server.close();
  rmSync(place, { recursive: true, force: true });
});

/** An empty product, with the commands that a person runs in it. */
function product(t) {
  const directory = mkdtempSync(path.join(place, "product-"));
  t.after(() => rmSync(directory, { recursive: true, force: true }));
  writeFileSync(path.join(directory, "package.json"), "{}");
  const file = (name) => path.join(directory, name);
  return {
    directory, file,
    read: (name) => JSON.parse(readFileSync(file(name), "utf8")),
    run: (words, cwd = directory, overrides = {}) => new Promise((done) => {
      const env = { ...process.env, HOME: place, STYLOS_TOKEN: token, STYLOS_PROJECT_URL: address, ...overrides };
      execFile(process.execPath, [path.join(installed, "product/cli.mjs"), ...words], { cwd, env }, (error, out, wrong) => done({ code: error?.code ?? 0, out, wrong }));
    }),
    /** What the build takes in place of `@stylos/ui/tokens.css`. */
    build(from = directory) {
      const { resolve: { alias: [{ find, replacement }] } } = stylos().config({ root: from });
      const css = readFileSync(replacement, "utf8");
      return { find, replacement, css: css.slice(css.indexOf("\n") + 1), first: css.slice(0, css.indexOf("\n")) };
    },
  };
}

test("init connects a product, and the build makes the styles of its project", async (t) => {
  const { read, run, build, file } = product(t);

  const { code, out, wrong } = await run(["init", address]);
  assert.deepEqual([code, wrong], [0, ""]);
  assert.match(out, /^example r1 connected/);
  assert.deepEqual(read("stylos.json"), { project: address, projectId: "example" });
  assert.deepEqual(read("stylos.lock.json"), answer, "the revision is kept as it was published");

  const made = build();
  assert.equal(made.css, resolveRevision(root, answer).css, "the same file as from the generator in this repository");
  assert.equal(made.first, `/* example, revision 1, Stylos ${version}. Made from stylos.lock.json at the build — do not edit. */`);
  assert.equal(made.replacement, file("node_modules/.stylos/tokens.css"));
  assert.deepEqual(["@stylos/ui/tokens.css", "@stylos/ui/tokens.css?inline", "@stylos/ui/tokens.css.map", "@stylos/ui/text.css"].map((name) => made.find.test(name)),
    [true, true, false, false]);
});

test("the build says what to run when the product has no project", (t) => {
  assert.throws(() => product(t).build(), /not connected to a project\. Run npx stylos init/);
});

test("the trial product has a revision of this build", async () => {
  const record = JSON.parse(readFileSync(path.join(root, "apps/example/stylos.lock.json"), "utf8"));
  assert.deepEqual(record, (await examples()).revisions[0], "refresh the example lock as apps/example/README.md says");
});

test("pull takes the last revision, says what changed, and works from any directory of the product", async (t) => {
  const { read, run, build, file } = product(t);
  await run(["init", address]);
  assert.match((await run(["pull"])).out, /already installed/);
  answer = second;
  mkdirSync(file("src/pages"), { recursive: true });
  const result = await run(["pull"], file("src/pages"));
  assert.equal(result.code, 0, result.wrong);
  assert.match(result.out, /height of a medium object: 40 px → 34 px/);
  assert.match(result.out, /primary: indigo → teal/);
  assert.deepEqual(read("stylos.lock.json"), second);
  assert.equal(build(file("src")).css, resolveRevision(root, second).css);
});

test("while a person works, a new revision renews the styles and tells Vite", async (t) => {
  const { run, file } = product(t);
  await run(["init", address]);
  const plugin = stylos();
  const { resolve: { alias: [{ replacement }] } } = plugin.config({ root: file(".") });
  const [handlers, told, errors] = [{}, [], []];
  const watcher = { add() {}, on(event, handler) { handlers[event] = handler; return watcher; }, emit: (...words) => told.push(words) };
  plugin.configureServer({ watcher, config: { logger: { error: (text) => errors.push(text) } } });

  answer = second;
  await run(["pull"]);
  handlers.change(file("src/App.svelte"));
  assert.deepEqual(told, [], "another file changes nothing");
  handlers.change(file("stylos.lock.json"));
  assert.deepEqual(told, [["change", replacement]]);
  assert.ok(readFileSync(replacement, "utf8").endsWith(resolveRevision(root, answer).css));

  writeFileSync(file("stylos.lock.json"), "{");
  handlers.change(file("stylos.lock.json"));
  assert.match(errors[0], /is damaged/);
  assert.equal(told.length, 1, "the page keeps the styles that it has");
});

test("the installed package reproduces full revisions offline and rejects a different project, format or build", async (t) => {
  const { run, read, file, build } = product(t);
  const records = structuredClone(revisions);
  records[1].configuration.corners = { scale: 2, round: true };
  records[1].configuration.families = { Input: { corners: "scale" } };
  for (const record of records) {
    answer = record;
    const result = await run(record.revision === 1 ? ["init", address] : ["pull"]);
    assert.equal(result.code, 0, result.wrong);
    if (record.revision === 2) assert.match(result.out, /Input corners: inherit → scale/);
    if (record.revision === 3) assert.match(result.out, /corners.round: true → false/);
    if (record.revision === 3) assert.match(result.out, /palette: .* changed/);
    assert.deepEqual(read("stylos.lock.json"), record);
    assert.equal(read("stylos.json").projectId, "example");
    const { css, library } = await generateRevision(root, record);
    assert.equal(build().css, css);
    assert.equal(library.collections["palette.dark"].variables["teal/700"].values[0], record.configuration.colors.palette["teal/700"].dark);
    assert.deepEqual(library.project, { projectId: "example", revision: record.revision, build: record.system.build });
  }
  const last = revisions.at(-1);
  const before = readFileSync(file("stylos.lock.json"), "utf8");
  for (const override of [{ version: 99 }, { message: "rewrite" }, { projectId: "another" }, { system: { ...last.system, build: "bad" } }, { configuration: {} }]) {
    answer = { ...last, ...override };
    const result = await run(["pull"]);
    assert.equal(result.code, 1);
    assert.doesNotMatch(result.wrong, /\n\s+at /);
    assert.equal(readFileSync(file("stylos.lock.json"), "utf8"), before);
  }
  answer = { format: 1, id: "example", revision: 4 };
  assert.equal((await run(["pull"])).code, 1, "a full project cannot become a settings-only lock");
  assert.equal(readFileSync(file("stylos.lock.json"), "utf8"), before);
  assert.match(build().css, /--stylos-palette-dark-brick-700:/);
  answer = revisions[0];
  assert.equal((await run(["pull"])).code, 0, "an older publication can be adopted");
  assert.deepEqual(read("stylos.lock.json"), answer);
});

test("status pins a single discovery, reports builds and changes, and never writes", async t => {
  const { run, read, file } = product(t);
  await run(["init", address]);
  requests.length = 0;
  answer = second;
  const result = await run(["status", "--json"]);
  const report = JSON.parse(result.out);
  assert.equal(report.ok, true);
  assert.deepEqual([report.installed, report.published, report.current, report.compatible], [1, 2, false, true]);
  assert.deepEqual(report.installedSystem, first.system);
  assert.deepEqual(report.requiredSystem, second.system);
  assert.ok(report.changes.includes("primary: indigo → teal"));
  assert.deepEqual(requests, ["/api/connect/example/manifest.json", "/api/connect/example/2/stylos.lock.json"]);
  assert.deepEqual(read("stylos.lock.json"), first);
  assert.equal(existsSync(path.join(place, ".stylos")), false);
  assert.ok(!result.out.includes(token) && !readFileSync(file("stylos.json"), "utf8").includes(token));
  assert.match((await run(["init", address])).out, /Kept r1/);
  assert.deepEqual(read("stylos.lock.json"), first);

  alter = manifest => { manifest.system.build = "f".repeat(64); };
  const failed = await run(["status", "--json"]);
  const mismatch = JSON.parse(failed.out);
  assert.equal(failed.code, 1);
  assert.equal(mismatch.compatible, false);
  assert.equal(mismatch.requiredSystem.build, "f".repeat(64));
  assert.equal(mismatch.installedSystem.build, first.system.build);
  assert.match((await run(["pull"])).wrong, /matching @stylos/);
  assert.deepEqual(read("stylos.lock.json"), first);
});

test("numbered pull cannot follow a different revision or replace the lock on verification failure", async t => {
  const { run, file, build } = product(t);
  await run(["init", address]);
  const before = readFileSync(file("stylos.lock.json"));
  answer = second;
  const fail = async (reason, words = ["pull"]) => {
    const { code, out, wrong } = await run(words);
    assert.deepEqual([code, out], [1, ""]);
    assert.match(wrong, reason);
    assert.ok(!wrong.includes(token));
    assert.deepEqual(readFileSync(file("stylos.lock.json")), before);
  };
  await fail(/manifest/, ["pull", "--revision", "3"]);
  assert.equal(requests.at(-1), "/api/connect/example/3/manifest.json");
  corrupt = true;
  await fail(/checksum/);
  corrupt = false;
  alter = m => { m.sha256["tokens.css"] = hash("wrong"); };
  await fail(/Generated CSS/);
  alter = m => { m.revision = 3; };
  await fail(/Lock identity/);
  alter = m => { m.projectId = "other"; };
  await fail(/manifest/);
  for (status of [302, 401, 404, 503]) await fail(/HTTP|token|publication/);
  assert.ok(!requests.includes("/stolen"));
  assert.equal(build().css, resolveRevision(root, first).css);
});

test("credentials stay bound to the exact URL and init refuses invalid or untrusted targets", async t => {
  const { file, run, directory } = product(t);
  for (const candidate of ["file:///tmp/x", "http://example.org/api/connect/example/", address+"?token="+token,
    address+"#x", address.replace("127.", "user@127."), address.replace("example", "other")]) {
    const failed = await run(["init", candidate]);
    assert.equal(failed.code, 1);
    assert.ok(!failed.wrong.includes(token));
  }
  assert.equal(requests.length, 0);
  assert.equal(existsSync(file("stylos.json")), false);
  assert.match((await run(["init", address], directory, { STYLOS_TOKEN: undefined })).wrong, /terminal/);
  assert.match((await run(["init", address, token])).wrong, /Connect URL/);
  assert.match((await run(["pull"])).wrong, /Connect the product/);
  await run(["init", address]);
  writeFileSync(file("stylos.json"), JSON.stringify({ project: address.replace("127.0.0.1", "localhost"), projectId: "example" }));
  assert.match((await run(["pull"])).wrong, /trusted Connect URL/);
  assert.match((await run(["init", address])).wrong, /Different project/);
  assert.equal(requests.length, 2);
});

test("offline Vite rejects a conflicting build, missing lock or damaged file", async t => {
  const { run, file, build } = product(t);
  await run(["init", address]);
  writeFileSync(file("stylos.lock.json"), JSON.stringify({ ...first, system: { ...first.system, build: "bad" } }));
  assert.throws(() => build(), /requires Stylos/);
  writeFileSync(file("stylos.lock.json"), "<<<<<<< HEAD");
  assert.throws(() => build(), /is damaged/);
  rmSync(file("stylos.lock.json"));
  assert.throws(() => build(), /There is no stylos\.lock\.json/);
});

test("the generator fingerprint ignores the CLI and Figma installer but includes offline build code", t => {
  const checkout = mkdtempSync(path.join(place, "inputs-"));
  t.after(() => rmSync(checkout, { recursive: true, force: true }));
  for (const name of ["package.json", "package-lock.json", "tokens", "docs/components/registry", "docs/components/families",
    "figma/text-styles.yaml", "tools/lib", "tools/recipes", "tools/figma", "packages/engine/src", "packages/engine/package.json",
    "packages/ui/src", "packages/ui/product", "packages/ui/package.json", "apps/figma-plugin", "assets/fonts", "assets/icons/manifest.yaml"]) {
    cpSync(path.join(root, name), path.join(checkout, name), { recursive: true });
  }
  cpSync(path.join(root, "tools"), path.join(checkout, "tools"), {
    recursive: true, filter: file => file === path.join(root, "tools") || file.endsWith(".mjs"),
  });
  const expected = systemOf(root);
  assert.deepEqual(systemOf(checkout), expected);
  for (const name of ["cli.mjs", "cli/connect.mjs"]) writeFileSync(path.join(checkout, "packages/ui/product", name), "// different CLI");
  assert.deepEqual(systemOf(checkout), expected);
  for (const name of ["apps/figma-plugin/code.mts", "tools/build-figma-plugin.mjs", "tools/figma/apply.mts"]) {
    writeFileSync(path.join(checkout, name), "// different installer");
  }
  assert.deepEqual(systemOf(checkout), expected);
  writeFileSync(path.join(checkout, "packages/ui/product/vite.mjs"), "// different plugin");
  assert.notEqual(systemOf(checkout).build, expected.build);
});
