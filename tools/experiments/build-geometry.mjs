import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { drawIcon, openFont, readManifest } from "../lib/icon-preset.mjs";
import { build } from "vite";
import { geometryLab } from "./geometry.mjs";

const source = name => readFileSync(new URL(name, import.meta.url), "utf8");
const { release } = geometryLab();
const font = await openFont(readManifest(fileURLToPath(new URL("../../", import.meta.url))));
const icons = Object.fromEntries(["add", "edit", "close", "arrow_drop_down"].map(name => [name, drawIcon(font, name)]));
const [{ output: [bundle] }] = await build({
  configFile: false, logLevel: "silent",
  build: { write: false, lib: {
    entry: fileURLToPath(new URL("matrix.mjs", import.meta.url)), formats: ["iife"], name: "Geometry",
  } },
});
const html = source("geometry-page.html").replace("/* MATRIX */", () => bundle.code)
  .replace("/* ICONS */", () => JSON.stringify(icons))
  .replace("/* RELEASE */", () => JSON.stringify(release).replaceAll("<", "\\u003c"));
const dir = new URL("../../build/geometry/", import.meta.url);
mkdirSync(dir, { recursive: true });
const out = new URL("index.html", dir);
writeFileSync(out, html);
console.log(fileURLToPath(out));
