import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { geometryLab } from "./geometry.mjs";

const source = name => readFileSync(new URL(name, import.meta.url), "utf8");
const { release } = geometryLab();
const html = source("geometry-page.html").replace("/* MATRIX */", () => source("matrix.mjs"))
  .replace("/* RELEASE */", () => JSON.stringify(release).replaceAll("<", "\\u003c"));
const dir = new URL("../../build/geometry/", import.meta.url);
mkdirSync(dir, { recursive: true });
const out = new URL("index.html", dir);
writeFileSync(out, html);
console.log(fileURLToPath(out));
