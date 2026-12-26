import test from "node:test";
import assert from "node:assert/strict";
import { composite, hexFromRgb, projectColor, relativeLuminance, rgbFromHex, toCoordinate } from "@stylos/engine";

test("sRGB red has distinct coordinates in OKLCH and D50 CIELCH", () => {
  const red = rgbFromHex("#F00");
  assert.deepEqual(red, [1, 0, 0]);
  for (const [space, expected] of [
    ["oklch", [62.79553606, 0.25768331, 29.23388519]],
    ["cielch", [54.29054295, 106.83719104, 40.85766878]],
  ]) {
    const point = toCoordinate(red, space);
    point.lch.forEach((value, i) => assert.ok(Math.abs(value - expected[i]) < 1e-6));
    assert.equal(projectColor(point).inGamut, true);
    assert.equal(projectColor(point).hex, "#ff0000");
  }
});

test("greys have no spurious hue and both endpoints stay within the project bounds", () => {
  for (const space of ["oklch", "cielch"]) for (const hex of ["#000000", "#777777", "#ffffff"]) {
    const point = toCoordinate(rgbFromHex(hex), space);
    assert.deepEqual(point.lch.slice(1), [0, 0]);
    assert.equal(projectColor(point).hex, hex);
  }
});

test("gamut mapping preserves the authored coordinates independently of the preview", () => {
  for (const [space, lch, hex] of [
    ["oklch", [55, 0.33, 276.1], "#554eff"],
    ["cielch", [50, 150, 30], "#e90033"],
  ]) {
    const edit = { space, lch: [...lch] };
    const result = projectColor(edit, 0.4);
    assert.deepEqual(edit.lch, lch);
    edit.lch[1] = 0;
    assert.deepEqual(result.source, { space, lch });
    assert.equal(result.inGamut, false);
    assert.equal(result.alpha, 0.4);
    assert.equal(hexFromRgb(result.rgb), hex);
    assert.equal(result.hex, hex);
    assert.notDeepEqual(result.rgb, rgbFromHex(hex));
  }
});

test("layers retain fractional opacity and precision until a backdrop is supplied", () => {
  const white = projectColor("#fff");
  const layer = composite(projectColor("#f00", 0.5), projectColor("#00f", 0.5));
  assert.deepEqual(layer, { rgb: [2 / 3, 0, 1 / 3], alpha: 0.75 });
  const result = composite(layer, white);
  assert.deepEqual(result, { rgb: [0.75, 0.25, 0.5], alpha: 1 });
  assert.equal(hexFromRgb(result.rgb), "#bf4080");
  assert.equal(hexFromRgb(composite(projectColor("#000", 0.5), white).rgb), "#808080");
  assert.deepEqual(composite(white, layer), { rgb: [1, 1, 1], alpha: 1 });
  const invisible = projectColor("#abc", 0);
  assert.deepEqual(composite(invisible, layer), layer);
  assert.deepEqual(composite(invisible, invisible), { rgb: [0, 0, 0], alpha: 0 });
});

test("luminance uses linear channels", () => {
  assert.equal(relativeLuminance([1, 0, 0]), 0.2126);
  assert.ok(Math.abs(relativeLuminance(rgbFromHex("#808080")) - 0.2158605) < 1e-7);
});

test("malformed coordinates, channels and opacity fail before conversion", () => {
  for (const source of ["fff", "#0000", "#ffeeaa80", "#xyz", null, { space: "lab", lch: [0, 0, 0] }]) {
    assert.throws(() => projectColor(source), /Expected|Invalid/);
  }
  for (const lch of [[0, 0], [101, 0, 0], [0, 0.51, 0], [0, 0, -1], [0, NaN, 0], Array(3)]) {
    assert.throws(() => projectColor({ space: "oklch", lch }), /coordinates/);
  }
  assert.throws(() => projectColor({ space: "cielch", lch: [0, 151, 0] }), /out of range/);
  assert.throws(() => toCoordinate([0, 0, 0], "p3"), /space/);
  for (const value of [-1, 1.1, NaN, Infinity, "1"]) {
    assert.throws(() => projectColor("#fff", value), /Opacity/);
    assert.throws(() => composite(projectColor("#fff"), { rgb: [1, 0, 0], alpha: value }), /Opacity/);
    assert.throws(() => hexFromRgb([0, value, 0]), /sRGB/);
  }
});
