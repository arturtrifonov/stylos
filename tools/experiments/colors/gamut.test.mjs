import test from "node:test";
import assert from "node:assert/strict";
import { projectColor } from "@stylos/engine";
import { column, paint } from "../../../apps/studio/src/colors/gamut.mjs";

test("the gamut centres each step and interpolates hue across zero", () => {
  const stops = [[40, .1, 352], [60, .1, 8]];
  assert.deepEqual(column(stops, .25), stops[0]);
  assert.deepEqual(column(stops, .75), stops[1]);
  assert.deepEqual(column(stops, .5), [50, .1, 0]);
});

for (const mode of ["oklch", "cielch"]) {
  test(mode + " fields show the available colours and leave unavailable coordinates empty", () => {
    const chroma = mode === "oklch" ? .33 : 134;
    const colors = [[78, chroma * .16, 135], [55, chroma * .58, 273], [21, chroma * .3, 300]];
    const width = 15, height = 37;
    for (const [axis, max] of [100, chroma, 360].entries()) {
      const field = paint({ width, height, colors, mode, axis, max });
      let filled = 0;
      for (let x = 0; x < width; x++) {
        const lch = column(colors, (x + .5) / width);
        for (let y = 0; y < height; y++) {
          lch[axis] = max * (1 - y / (height - 1));
          const sample = projectColor({ space: mode, lch });
          const i = (y * width + x) * 4;
          assert.equal(field[i + 3], sample.inGamut ? 255 : 0);
          if (!sample.inGamut) continue;
          filled++;
          assert.deepEqual([...field.slice(i, i + 3)], sample.rgb.map(c => Math.round(c * 255)));
        }
      }
      assert.ok(filled > 0 && filled < width * height);
    }
  });
}
