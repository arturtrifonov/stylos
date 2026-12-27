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
import { TODAY, applySetting, settingWith } from "./lib/setting.mjs";

const root = path.resolve(fileURLToPath(new URL("..", import.meta.url)));
const { version } = JSON.parse(readFileSync(path.join(root, "package.json"), "utf8"));
const TEAL = settingWith({ anchor: 34, difference: 0.16, densities: ["regular"], tones: { primary: "teal" } });

/** The package as a product has it: away from this repository, with nothing but its own files. */
const place = mkdtempSync(path.join(tmpdir(), "stylos-package-"));
const installed = path.join(place, "node_modules/@stylos/ui");
buildGenerator(root, path.join(installed, "dist/generator"));
for (const name of ["product", "package.json"]) cpSync(path.join(root, "packages/ui", name), path.join(installed, name), { recursive: true });
const { stylos } = await import(pathToFileURL(path.join(installed, "product/vite.mjs")));

/** A service that answers what the test publishes: a revision, or a status with a text. */
let answer;
const server = createServer((request, response) => {
  const { status = 200, body = JSON.stringify(answer) } = answer?.body === undefined ? {} : answer;
  response.writeHead(request.url === "/projects/acme.json" ? status : 404).end(body);
});
await new Promise((ready) => server.listen(0, "127.0.0.1", ready));
const address = `http://127.0.0.1:${server.address().port}/projects/acme.json`;
test.after(() => {
  server.close();
  rmSync(place, { recursive: true, force: true });
});

const revision = (number, settings, more) => ({ format: 1, id: "acme", name: "Acme", revision: number, stylos: version, settings, ...more });

/** An empty product, with the commands that a person runs in it. */
function product(t) {
  const directory = mkdtempSync(path.join(place, "product-"));
  t.after(() => rmSync(directory, { recursive: true, force: true }));
  writeFileSync(path.join(directory, "package.json"), "{}");
  const file = (name) => path.join(directory, name);
  return {
    directory, file,
    read: (name) => JSON.parse(readFileSync(file(name), "utf8")),
    run: (words, cwd = directory) => new Promise((done) => {
      execFile(process.execPath, [path.join(installed, "product/cli.mjs"), ...words], { cwd }, (error, out, wrong) => done({ code: error?.code ?? 0, out, wrong }));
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
  answer = revision(3, TEAL);
  const { code, out, wrong } = await run(["init", address]);
  assert.deepEqual([code, wrong], [0, ""]);
  assert.match(out, /^Acme, revision 3\. The product is connected\./);
  assert.deepEqual(read("stylos.json"), { project: address });
  assert.deepEqual(read("stylos.lock.json"), answer, "the revision is kept as it was published");

  const made = build();
  assert.equal(made.css, applySetting(root, TEAL).css, "the same file as from the generator in this repository");
  assert.equal(made.first, `/* Acme, revision 3, Stylos ${version}. Made from stylos.lock.json at the build — do not edit. */`);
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
  answer = revision(1, TODAY);
  await run(["init", address]);
  assert.equal((await run(["pull"])).out, "Acme: the product has the last revision, 1.\n");

  answer = revision(2, TEAL);
  mkdirSync(file("src/pages"), { recursive: true });
  const { code, out } = await run(["pull"], file("src/pages"));
  assert.equal(code, 0);
  assert.deepEqual(out.trim().split("\n"), [
    "Acme: revision 1 → 2.",
    "  height of a medium object: 40 px → 34 px",
    "  difference between sizes: 20 % → 16 %",
    "  densities: compact, regular, spacious → regular",
    "  primary: indigo → teal",
    "Build the product to see it.",
  ]);
  assert.equal(read("stylos.lock.json").revision, 2);
  assert.equal(build(file("src")).css, applySetting(root, TEAL).css, "the root of Vite may be inside the product");
});

test("a failed pull leaves the product as it was", async (t) => {
  const { run, file, build } = product(t);
  answer = revision(1, TODAY);
  await run(["init", address]);
  const before = readFileSync(file("stylos.lock.json"), "utf8");
  const [release, format, setting] = [revision(2, TEAL, { stylos: "99.0.0" }), revision(2, TEAL, { format: 2 }), revision(2, { ...TEAL, anchor: 33 })];
  for (const [published, reason] of [
    [release, new RegExp(`Acme, revision 2, is made for Stylos 99\\.0\\.0, and the product has ${version.replaceAll(".", "\\.")}\\. Update @stylos/ui to 99\\.0\\.0\\.`)],
    [revision(2, TEAL, { stylos: "0.0.9" }), /Publish the project again in the service, and run npx stylos pull\. Or install @stylos\/ui 0\.0\.9\./],
    [format, /has the format 2, which Stylos .* cannot read\. Update @stylos\/ui\./],
    [setting, /does not allow:\n {2}anchor is 33\. A product may choose 32, 34/],
    [revision(2, TEAL, { name: "" }), /has no id, name, revision or release/],
    [{ settings: TEAL }, /does not hold the settings of a Stylos project/],
    [null, /does not hold the settings of a Stylos project/],
    [{ body: "<!doctype html>" }, /does not hold the settings of a Stylos project/],
    [{ status: 404, body: "" }, /has no published project\. Check the address/],
    [{ status: 503, body: "" }, /answers with the error 503/],
  ]) {
    answer = published;
    const { code, out, wrong } = await run(["pull"]);
    assert.deepEqual([code, out], [1, ""]);
    assert.match(wrong, reason);
    assert.doesNotMatch(wrong, /\n\s+at /, "a person gets a sentence and not a stack");
    assert.equal(readFileSync(file("stylos.lock.json"), "utf8"), before);
  }
  assert.equal(build().css, applySetting(root, TODAY).css);
});

test("the build needs no service, and stops when the package is of another release", async (t) => {
  const { run, file, read, build } = product(t);
  answer = revision(1, TODAY);
  await run(["init", address]);
  // Nothing answers at this address.
  writeFileSync(file("stylos.json"), JSON.stringify({ project: "http://127.0.0.1:9/projects/acme.json" }));
  assert.match((await run(["pull"])).wrong, /does not answer/);
  assert.equal(build().css, applySetting(root, TODAY).css);

  writeFileSync(file("stylos.lock.json"), JSON.stringify({ ...read("stylos.lock.json"), stylos: "99.0.0" }));
  assert.throws(() => build(), /is made for Stylos 99\.0\.0/);
  writeFileSync(file("stylos.lock.json"), "<<<<<<< HEAD");
  assert.throws(() => build(), /stylos\.lock\.json is damaged: .* Run npx stylos pull/);
  rmSync(file("stylos.lock.json"));
  assert.throws(() => build(), /There is no stylos\.lock\.json\. Run npx stylos pull/);
});

test("pull repairs a file that a merge damaged", async (t) => {
  const { run, file, read } = product(t);
  answer = revision(1, TODAY);
  await run(["init", address]);
  writeFileSync(file("stylos.lock.json"), "<<<<<<< HEAD");
  assert.equal((await run(["pull"])).out, "Acme, revision 1.\n");
  assert.deepEqual(read("stylos.lock.json"), answer);
});

test("init refuses what it cannot connect, and writes nothing", async (t) => {
  const { run, file, directory } = product(t);
  answer = revision(1, TODAY);
  const fails = async (words, reason, cwd) => {
    const { code, wrong } = await run(words, cwd);
    assert.equal(code, 1);
    assert.match(wrong, reason);
  };
  await fails(["init"], /Name the address of the project/);
  await fails(["init", "acme"], /acme is not an address/);
  await fails(["init", "file:///etc/hosts"], /is not an address/);
  await fails(["init", address.replace("acme", "other")], /has no published project/);
  mkdirSync(file("empty"));
  await fails(["init", address], /no package\.json here/, file("empty"));
  await fails(["pull"], /Connect the product first/);
  await fails([], /npx stylos init <address>/);
  await fails(["push"], /npx stylos init <address>/);
  assert.equal(["stylos.json", "stylos.lock.json"].some((name) => existsSync(path.join(directory, name))), false);

  await run(["init", address]);
  await fails(["init", `${address}?other`], /The product is connected to .* delete stylos\.json first/);
  assert.equal((await run(["init", address])).code, 0, "the same project may be connected again");
});

test("the name of a project cannot end the comment in the styles", async (t) => {
  const { run, build } = product(t);
  answer = revision(1, TODAY, { name: "A**//{}" });
  await run(["init", address]);
  assert.equal(build().first.indexOf("*/"), build().first.length - 2);
});

test("while a person works, a new revision renews the styles and tells Vite", async (t) => {
  const { run, file } = product(t);
  answer = revision(1, TODAY);
  await run(["init", address]);
  const plugin = stylos();
  const { resolve: { alias: [{ replacement }] } } = plugin.config({ root: file(".") });
  const [handlers, told, errors] = [{}, [], []];
  const watcher = { add() {}, on(event, handler) { handlers[event] = handler; return watcher; }, emit: (...words) => told.push(words) };
  plugin.configureServer({ watcher, config: { logger: { error: (text) => errors.push(text) } } });

  answer = revision(2, TEAL);
  await run(["pull"]);
  handlers.change(file("src/App.svelte"));
  assert.deepEqual(told, [], "another file changes nothing");
  handlers.change(file("stylos.lock.json"));
  assert.deepEqual(told, [["change", replacement]]);
  assert.ok(readFileSync(replacement, "utf8").endsWith(applySetting(root, TEAL).css));

  writeFileSync(file("stylos.lock.json"), "{");
  handlers.change(file("stylos.lock.json"));
  assert.match(errors[0], /is damaged/);
  assert.equal(told.length, 1, "the page keeps the styles that it has");
});

test("the installed package reproduces full revisions offline and rejects a different project, format or build", async (t) => {
  const { run, read, file, build } = product(t);
  const { revisions } = structuredClone(await examples());
  revisions[1].configuration.corners = { scale: 2, round: true };
  revisions[1].configuration.families = { Input: { corners: "scale" } };
  for (const record of revisions) {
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
  answer = revision(4, TODAY, { id: "example" });
  assert.equal((await run(["pull"])).code, 1, "a full project cannot become a settings-only lock");
  assert.equal(readFileSync(file("stylos.lock.json"), "utf8"), before);
  assert.match(build().css, /--stylos-palette-dark-brick-700:/);
  answer = revisions[0];
  assert.equal((await run(["pull"])).code, 0, "an older publication can be adopted");
  assert.deepEqual(read("stylos.lock.json"), answer);
});
