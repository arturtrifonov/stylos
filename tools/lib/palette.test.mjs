import test from "node:test";
import assert from "node:assert/strict";
import { fileURLToPath } from "node:url";
import { rgbFromHex, toCoordinate } from "@stylos/engine";
import { loadSystemInputs } from "./engine-inputs.mjs";
import { defaultProject, openProject, saveRevision, publishRevision } from "./project.mjs";
import { resolvePrepared } from "./setting.mjs";

const root = fileURLToPath(new URL("../../", import.meta.url));
const inputs = loadSystemInputs(root);
const { editPalette } = inputs.engine;
const start = defaultProject(root).draft.configuration;
const paths = (...paths) => ({ kind: "paths", paths });
const row = { kind: "rows", hues: ["indigo"] };
const cell = paths("indigo/700");
const all = { kind: "all" };
const both = ["light", "dark"];
const edit = (config, target, operation, modes = ["dark"]) =>
  editPalette(config, { kind: "edit", target, modes, operation });
const color = value => ({ kind: "color", value });
const point = (...lch) => ({ space: "oklch", lch });
const hue = { space: "oklch", channel: "hue" };
const chroma = { space: "oklch", channel: "chroma" };
const lighten = { kind: "shift", channel: "lightness", space: "oklch", value: 5 };
const read = (config, path, mode = "dark") => config.colors.coordinates[`${mode}:${path}`] ??
  toCoordinate(rgbFromHex(config.colors.palette[path][mode]), "oklch");

test("dark bulk edit excludes black, white and named rows, preserving other modes and bindings", () => {
  const before = structuredClone(start);
  const target = { ...all, excludeHues: ["slate", "neutral", "gray", "zinc", "stone"] };
  const { configuration, changed } = edit(start, target, { ...chroma, kind: "scale", value: 0.85 });
  for (const [path, original] of Object.entries(start.colors.palette)) {
    const [name] = path.split("/");
    assert.equal(configuration.colors.palette[path].light, original.light);
    if (name === "mono" || target.excludeHues.includes(name)) {
      assert.deepEqual(configuration.colors.palette[path], original);
      assert.ok(!changed.includes("dark:" + path));
    } else {
      const [l, c, h] = read(start, path).lch;
      assert.deepEqual(read(configuration, path), point(l, c * 0.85, h));
    }
  }
  assert.deepEqual(configuration.colors.roles, before.colors.roles);
  configuration.colors.roles["border/primary"].dark = "palette/mono/black";
  configuration.colors.palette["blue/100"].light = "#000000";
  assert.deepEqual(start, before);
});

test("one preview reads the starting snapshot, including a return to zero", () => {
  const target = { kind: "rows", hues: ["indigo", "blue"], range: [500, 700] };
  const first = edit(start, target, lighten);
  const second = edit(start, target, { ...lighten, value: 2 });
  assert.equal(first.changed.length, 6);
  assert.equal(read(second.configuration, "blue/600").lch[0], read(start, "blue/600").lch[0] + 2);
  assert.deepEqual(edit(start, target, { ...lighten, value: 0 }).configuration, start);
  assert.deepEqual(edit(start, target, { ...chroma, kind: "scale", value: 1 }).changed, []);
  assert.deepEqual(first.configuration.colors.palette["blue/400"], start.colors.palette["blue/400"]);
  assert.deepEqual(edit(start, paths("mono/black"), color("#abc")).changed, ["dark:mono/black"]);
});

test("copy one channel from a cell or a whole row independently per mode", () => {
  const copy = { kind: "copy", space: "oklch", channel: "lightness", from: "indigo/700" };
  const result = edit(start, { kind: "steps", steps: [700] }, copy, both);
  const rows = edit(start, { kind: "rows", hues: ["red", "green"] },
    { kind: "copyRow", space: "oklch", channel: "lightness", fromHue: "indigo" }, both);
  for (const mode of both) {
    const [l] = read(start, "indigo/700", mode).lch;
    const [, c, h] = read(start, "red/700", mode).lch;
    assert.deepEqual(read(result.configuration, "red/700", mode), point(l, c, h));
    assert.equal(read(rows.configuration, "green/50", mode).lch[0], read(start, "indigo/50", mode).lch[0]);
  }
  assert.deepEqual(result.configuration.colors.palette["red/600"], start.colors.palette["red/600"]);
  assert.equal(result.changed.includes("dark:indigo/700"), false);
});

test("authored edits survive identical previews and convert directly across spaces", () => {
  const a = edit(start, cell, color(point(55, 0.27, 276.1))).configuration;
  const b = edit(a, cell, { ...chroma, kind: "set", value: 0.33 });
  assert.deepEqual(b.changed, ["dark:indigo/700"]);
  assert.deepEqual(b.outOfGamut, b.changed);
  assert.equal(a.colors.palette["indigo/700"].dark, b.configuration.colors.palette["indigo/700"].dark);
  const shifted = edit(b.configuration, cell, { ...lighten, space: "cielch" });
  const converted = read(shifted.configuration, "indigo/700");
  assert.equal(converted.space, "cielch");
  assert.ok(Math.abs(converted.lch[1] - 139.15873) < 1e-4);
  const fit = edit(b.configuration, all, { kind: "fitSrgb" });
  assert.deepEqual(fit.changed, b.changed);
  assert.deepEqual(fit.configuration.colors.coordinates, {});
  assert.deepEqual(fit.configuration.colors.palette, b.configuration.colors.palette);
  const exact = edit(b.configuration, cell, color("#123456"));
  assert.deepEqual(exact.configuration.colors.coordinates, {});
  const inside = edit(start, cell, color(point(50, 0.05, 120))).configuration;
  assert.deepEqual(edit(inside, cell, { kind: "fitSrgb" }).configuration, inside);
});

test("curves evaluate only their interval, use numeric spacing and distinguish hue from offsets", () => {
  const base = edit(start, row, color(point(55, 0.1, 350))).configuration;
  const curve = { ...hue, kind: "curve", operation: "set", points: [[100, 350], [500, 10], [700, 50]] };
  const { configuration } = edit(base, row, curve);
  assert.equal(read(configuration, "indigo/200").lch[2], 355);
  assert.equal(read(configuration, "indigo/300").lch[2], 0);
  assert.equal(read(configuration, "indigo/600").lch[2], 30);
  assert.equal(read(configuration, "indigo/700").lch[2], 50);
  assert.equal(read(configuration, "indigo/800").lch[2], 350);
  const relative = edit(base, row, { ...curve, operation: "shift", points: [[100, -150], [500, 150]] });
  assert.equal(read(relative.configuration, "indigo/300").lch[2], 350);
  assert.equal(read(relative.configuration, "indigo/500").lch[2], 140);
  const bounded = edit(base, cell, { ...lighten, value: 60 });
  assert.deepEqual(bounded.limited, ["dark:indigo/700"]);
  assert.equal(read(bounded.configuration, "indigo/700").lch[0], 100);
});

test("turns wrap in both directions and a full turn preserves unrounded source data", () => {
  const base = edit(start, cell, color(point(50, 0.1, 350))).configuration;
  const turn = { ...hue, kind: "shift", value: 20 };
  const rotated = edit(base, cell, turn);
  assert.deepEqual(read(rotated.configuration, "indigo/700"), point(50, 0.1, 10));
  assert.deepEqual(edit(rotated.configuration, cell, { ...turn, value: -20 }).configuration, base);
  assert.deepEqual(edit(start, all, { ...turn, value: 360 }).changed, []);
});

test("an unrepresentable cross-space edit names the failing cell and leaves all colours intact", () => {
  const base = edit(start, cell, color(point(55, 0.4, 276.1))).configuration;
  const before = structuredClone(base);
  assert.throws(() => edit(base, paths("red/700", "indigo/700"), { ...lighten, space: "cielch" }),
    /dark:indigo\/700 in cielch/);
  assert.deepEqual(base, before);
});

test("new rows keep authored coordinates and reset can use an earlier configuration", () => {
  const source = edit(start, cell, color(point(55, 0.33, 276.1))).configuration;
  const copy = editPalette(source, { kind: "addHue", hue: "brand", from: "indigo" });
  assert.deepEqual(copy.outOfGamut, ["dark:brand/700"]);
  assert.deepEqual(copy.configuration.colors.palette["brand/700"], source.colors.palette["indigo/700"]);
  const changed = edit(copy.configuration, paths("brand/700"), color("#fff")).configuration;
  assert.throws(() => edit(changed, paths("indigo/700", "brand/700"), { kind: "reset" }), /No reset value/);
  const reset = edit(changed, paths("brand/700"), { kind: "reset", from: copy.configuration });
  assert.deepEqual(reset.configuration, copy.configuration);
  read(reset.configuration, "brand/700").lch[0] = 0;
  assert.equal(read(copy.configuration, "brand/700").lch[0], 55);
  assert.deepEqual(edit(source, row, { kind: "reset" }).configuration, start);
});

test("step insertion interpolates every row and mode using the original neighbours", () => {
  const a = edit(start, cell, color(point(50, 0.1, 350))).configuration;
  const b = edit(a, paths("indigo/800"), color(point(70, 0.1, 10))).configuration;
  const { configuration, changed } = editPalette(b, { kind: "addStep", step: 725, space: "oklch" });
  assert.deepEqual(read(configuration, "indigo/725"), point(55, 0.1, 355));
  assert.notDeepEqual(read(configuration, "indigo/725", "light"), point(55, 0.1, 355));
  assert.equal(changed.length, 2 * Object.keys(start.colors.palette).filter(p => p.endsWith("/700")).length);
  assert.ok(!("mono/725" in configuration.colors.palette));
  assert.equal(b.colors.palette["indigo/725"], undefined);
});

test("invalid inputs never partially change the project or broaden the target", () => {
  const original = structuredClone(start);
  for (const target of [paths("blue/700", "missing/700"), paths(), { ...row, range: null },
    { ...row, range: [800, 700] }, { ...all, excludeHue: ["red"] }, { ...all, excludeHues: null },
    { kind: "steps", steps: [333] }, { kind: "rows", hues: ["mono"] }]) {
    assert.throws(() => edit(start, target, lighten));
  }
  for (const operation of [{ ...lighten, value: NaN }, { ...lighten, kind: "set", value: 101 },
    { ...chroma, kind: "scale", value: -1 }, { ...hue, kind: "copy", from: "missing/100" },
    { ...hue, kind: "curve", operation: "set", points: [[200, 1], [200, 2]] },
    color("#badHEX"), { kind: "unknown" }]) assert.throws(() => edit(start, row, operation));
  for (const modes of [[], ["dark", "dark"], ["dark", "other"]]) assert.throws(() => edit(start, row, lighten, modes));
  assert.throws(() => editPalette(start, { kind: "addStep", step: 700, space: "oklch" }), /already exists/);
  assert.throws(() => editPalette(start, { kind: "addHue", hue: "mono", from: "blue" }));
  assert.deepEqual(start, original);
});

test("a saved curve and new step reproduce the same CSS and Figma colours after reopening", async () => {
  const inserted = editPalette(start, { kind: "addStep", step: 750, space: "oklch" });
  const result = edit(inserted.configuration, { kind: "rows", hues: ["indigo", "teal"] },
    { ...chroma, kind: "curve", operation: "set", points: [[700, 0.3], [800, 0.4]] });
  const project = defaultProject(root);
  project.draft.configuration = result.configuration;
  const preview = resolvePrepared(inputs, result.configuration);
  const reopened = openProject(JSON.parse(JSON.stringify(saveRevision(root, project))));
  assert.deepEqual(reopened.revisions[0].configuration, result.configuration);
  const { output } = await publishRevision(root, reopened);
  assert.ok(output.css === preview.css);
  for (const path of ["teal/750", "indigo/750"]) {
    assert.ok(result.outOfGamut.includes("dark:" + path));
    assert.equal(output.library.collections["palette.dark"].variables[path].values[0], result.configuration.colors.palette[path].dark);
  }
});
