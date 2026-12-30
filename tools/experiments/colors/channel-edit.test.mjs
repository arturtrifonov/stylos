import test from "node:test";
import assert from "node:assert/strict";
import { fileURLToPath } from "node:url";
import { projectColor } from "@stylos/engine";
import { loadSystemInputs } from "../../lib/engine-inputs.mjs";
import { defaultProject } from "../../lib/project.mjs";
import { channelEdit, coordinate, gamutLimit } from "../../../apps/studio/src/colors/channel-edit.mjs";

test("a fast hue drag stops before a gap, but a typed hue can select another band", () => {
  const point = { space:"oklch", lch:[65, 0.2, 140] };
  const limit = gamutLimit(point, 2);
  assert.ok(projectColor({ space:point.space, lch:[65, 0.2, 320] }).inGamut);
  const end = limit(320);
  assert.ok(end > 145 && end < 146);
  assert.equal(limit(142), 142);
  assert.equal(limit(320), end);
  assert.equal(limit(320, true), 320);
  assert.ok(limit(0) > 137);
  assert.deepEqual(point.lch, [65, 0.2, 140]);
});

test("starting outside sRGB leaves other channels intact", () => {
  const point = { space:"oklch", lch:[55, .32, 277] };
  assert.ok(!projectColor(point).inGamut);
  const chroma = gamutLimit(point, 1)(.31);
  assert.ok(projectColor({ space:point.space, lch:[55, chroma, 277] }).inGamut);
  assert.equal(gamutLimit(point, 1)(.12), .12);
  assert.deepEqual(point.lch, [55, .32, 277]);
});

const root = fileURLToPath(new URL("../../../", import.meta.url));
const { engine } = loadSystemInputs(root);
const config = defaultProject(root).draft.configuration;
const steps = Object.keys(config.colors.palette).filter(p => p.startsWith("indigo/")).map(p => p.split("/")[1]);
const options = { hue:"indigo", mode:"light", modes:["light","dark"], index:steps.indexOf("700"), steps };

for (const space of ["oklch","cielch"]) {
  test(space + " limits each row member and theme independently from the starting draft", () => {
    for (const [axis, max] of [100, space === "oklch" ? .33 : 134, 360].entries()) {
      const edit = channelEdit(engine, { ...options, space, axis, row:true, locked:true });
      for (const input of [max, 0, max / 2]) {
        const { colors } = edit(config, input);
        for (const step of steps) for (const mode of options.modes) {
          const path = "indigo/" + step;
          const original = coordinate(config.colors, mode, path, space);
          const modified = coordinate(colors, mode, path, space);
          assert.ok(projectColor(modified).inGamut, mode + ":" + path);
          for (let i = 0; i < 3; i++) if (i !== axis) assert.equal(modified.lch[i], original.lch[i]);
        }
        assert.deepEqual(colors.palette["blue/700"], config.colors.palette["blue/700"]);
      }
    }
  });
}

test("unlocked edits retain original coordinates while the locked handle stops at the boundary", () => {
  const path = "indigo/700";
  for (const locked of [false, true]) {
    const edit = channelEdit(engine, { ...options, modes:["light"], space:"oklch", axis:1, locked });
    const colors = edit(config, .32).colors;
    const point = coordinate(colors, "light", path, "oklch");
    assert.equal(projectColor(point).inGamut, locked);
    if (!locked) assert.equal(point.lch[1], .32);
    else assert.ok(point.lch[1] > .255 && point.lch[1] < .256);
    assert.equal(colors.palette[path].dark, config.colors.palette[path].dark);
  }
});
