// Run after ui:generate and ui:build. Use an isolated package and a fresh Chrome profile.
import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { arch, cpus, platform, tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { build } from "vite";
import { svelte } from "@sveltejs/vite-plugin-svelte";
import * as api from "@stylos/engine";
import { examples } from "../../apps/example/fixtures.mjs";
import { packageUi } from "../package-ui-branch.mjs";
import { loadSystemInputs } from "../lib/engine-inputs.mjs";
import { renderProjectCss } from "../lib/css-output.mjs";
import { resolveRevision } from "../lib/revision.mjs";
import { scenarios, compare, checkExamples } from "./scenarios.mjs";
import { figmaCheck } from "./figma.mjs";
import { benchmark } from "./benchmark.mjs";

const root = fileURLToPath(new URL("../../", import.meta.url));
const chrome = process.env.CHROME_BIN || "google-chrome";
const bench = process.argv.includes("--bench");

async function installed(temp) {
  const ui = join(temp, "node_modules/@stylos/ui");
  packageUi(root, ui);
  const generator = join(ui, "dist/generator");
  const load = path => import(pathToFileURL(join(generator, path)));
  const api = await load("packages/engine/src/index.mjs");
  const { loadSystemInputs } = await load("tools/lib/engine-inputs.mjs");
  const { renderProjectCss } = await load("tools/lib/css-output.mjs");
  const { resolveRevision } = await load("tools/lib/revision.mjs");
  const { definition, engine, cssMetadata } = loadSystemInputs(generator);
  return { definition, api, engine, css: system => renderProjectCss(system, cssMetadata),
    revision: record => resolveRevision(generator, record) };
}

async function browser(temp, data) {
  const [{ output: [chunk] }] = await build({
    configFile: false, logLevel: "silent",
    build: { write: false, lib: {
      entry: join(root, "tools/engine/browser.mjs"), formats: ["iife"], name: "EngineCheck",
    } },
  });
  const styles = ["button", "button-icon", "button-inner", "tag", "tag-interactive", "input-text", "input-search", "text-area", "select", "dropdown", "dropdown-item-default"]
    .map(name => readFileSync(join(root, "packages/ui/dist/css", name + ".css"), "utf8")).join("\n");
  const page = join(temp, "check.html");
  writeFileSync(page, `<!doctype html><html data-theme="dark"><meta charset="utf-8">
    <meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'">
    <style id="tokens"></style><style>${styles} .stylos-button, .stylos-button-icon { transition: none }</style>
    <body><button class="stylos-button stylos-button-base" data-tone="primary" data-size="medium">Apply</button>
    <button class="stylos-button-icon stylos-button-base" data-tone="primary" data-size="medium"
      data-surface-layer="1" aria-label="Add"><span class="stylos-icon"></span></button>
    <div hidden>
      <div class="stylos-input-search"><div class="stylos-input-search-field" data-surface-layer="1"><input></div></div>
      <div class="stylos-text-area"><div class="stylos-text-area-field" data-surface-layer="1"><textarea style="height:200px"></textarea></div></div>
      <span class="stylos-tag-interactive-fill"></span>
      <div class="stylos-input-text"><div class="stylos-input-text-field" data-surface-layer="1"><input></div></div>
      <div class="stylos-select"><div class="stylos-select-field" data-surface-layer="1"><button class="stylos-select-trigger"></button></div></div>
      <div class="stylos-dropdown"><div class="stylos-dropdown-item-default"></div></div>
      <button class="stylos-button-inner"></button><span class="stylos-tag-fill"></span>
    </div>
    <script type="application/json" id="data">${JSON.stringify(data).replaceAll("<", "\\u003c")}</script>
    <script>${chunk.code.replaceAll("</script", "<\\/script")}</script></body></html>`);
  return readReport(temp, page);
}

async function inputForm(temp) {
  const [{ output }] = await build({
    configFile: false, logLevel: "silent", plugins: [svelte({ configFile: false })],
    define: { "process.env.NODE_ENV": JSON.stringify("production") },
    build: { write: false, lib: {
      entry: join(root, "tools/engine/input-form.mjs"), formats: ["iife"], name: "InputFormCheck",
    } },
  });
  const page = join(temp, "form.html");
  const css = output.find(asset => asset.fileName.endsWith(".css")).source;
  const js = output.find(asset => asset.type === "chunk").code;
  writeFileSync(page, `<!doctype html><meta charset="utf-8"><style>${css}</style>
    <body><script>${js.replaceAll("</script", "<\\/script")}</script></body>`);
  return readReport(temp, page, ["--virtual-time-budget=5000"]);
}

function readReport(temp, page, flags = []) {
  const dom = execFileSync(chrome, [...flags, "--headless", "--no-first-run", "--disable-background-networking",
    "--user-data-dir=" + join(temp, "profile"), "--dump-dom", pathToFileURL(page).href],
    { timeout: 300000, encoding: "utf8", stdio: ["ignore", "pipe", "inherit"], maxBuffer: 64 * 1024 * 1024 });
  const match = dom.match(/<body>RESULT:([^<]+)/);
  if (!match) throw new Error("Chrome did not return the engine report. Check CHROME_BIN and the browser log.");
  const report = JSON.parse(decodeURIComponent(match[1]));
  if (report.error) throw new Error("Chrome: " + report.error);
  return report.result;
}

async function run(temp) {
  const { definition, engine, cssMetadata } = loadSystemInputs(root);
  const node = { definition, api, engine, css: system => renderProjectCss(system, cssMetadata) };
  const offline = await installed(temp);
  compare(definition, offline.definition, "offline/definition");
  const { revisions } = await examples();
  const data = { definition, cssMetadata, revisions };
  const version = execFileSync(chrome, ["--version"], { encoding: "utf8" }).trim();
  console.log(`Node ${process.version}, ${version}, build ${definition.system.build}`);
  if (bench) {
    const report = { build: definition.system.build, node: process.version, browser: version,
      host: [platform(), arch(), cpus()[0]?.model], measurements: {} };
    for (const [name, runtime] of [["Node", node], ["Offline", offline], ["Chrome", null]]) {
      console.log("Measuring " + name);
      const rows = runtime ? [1, 5, 10].map(factor => benchmark(runtime, revisions[0].configuration, factor))
        : await browser(temp, data);
      report.measurements[name] = rows;
      for (const { factor, timings } of rows) console.log(`${factor}× P95 (ms)`, Object.fromEntries(
        Object.entries(timings).map(([key, value]) => [key, value.p95])));
    }
    mkdirSync(join(root, "build"), { recursive: true });
    writeFileSync(join(root, "build/engine-benchmark.json"), JSON.stringify(report, null, 2) + "\n");
    console.log("Wrote build/engine-benchmark.json");
    return;
  }

  const checkFigma = figmaCheck(root);
  const expected = {};
  scenarios(node, revisions, (name, output) => {
    checkExamples(name, output);
    checkFigma(name, output.system);
    expected[name] = output;
  });
  const names = Object.keys(expected);
  for (const record of revisions) {
    const fromPackage = offline.revision(record);
    const fromNode = resolveRevision(root, record);
    const name = "revision-" + record.revision;
    compare(expected[name].css, fromNode.css, "Node/" + name + "/css");
    compare(expected[name].css, fromPackage.css, "offline/" + name + "/css");
  }
  const offlineNames = [];
  scenarios(offline, structuredClone(revisions), (name, output) => {
    compare(expected[name], output, "offline/" + name);
    offlineNames.push(name);
  });
  compare(names, offlineNames, "offline/checkpoints");
  console.log("Node, Figma projections and offline package passed. Checking Chrome.");
  compare(names, await browser(temp, { ...data, expected }), "Chrome/checkpoints");
  compare("passed", await inputForm(temp), "Chrome/Input form");
  console.log(`OK: ${names.length} checkpoints in all three environments, including applied button styles and the Input form.`);
}

const temp = mkdtempSync(join(tmpdir(), "stylos-engine-"));
try {
  await run(temp);
} finally {
  rmSync(temp, { recursive: true, force: true, maxRetries: 3 });
}
