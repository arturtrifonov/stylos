// Huetone's padded interpolation places each stop at the centre of its column.
// Use the engine's conversion functions before gamut mapping. An unavailable
// point must leave a hole in the canvas, even when its mapped HEX is valid.
import {
  D50_to_D65, Lab_to_XYZ, LCH_to_Lab, OKLab_to_XYZ, OKLCH_to_OKLab,
  XYZ_to_lin_sRGB, gam_sRGB,
} from "../../../packages/engine/src/colors/vendor/conversions.mjs";

export function column(colors, x) {
  const pos = Math.max(0, Math.min(colors.length - 1, x * colors.length - 0.5));
  const i = Math.floor(pos);
  return colors[i].map((a, k) => {
    let delta = colors[Math.ceil(pos)][k] - a;
    if (k === 2 && Math.abs(delta) > 180) delta -= Math.sign(delta) * 360;
    const value = a + delta * (pos - i);
    return k === 2 ? (value + 360) % 360 : value;
  });
}

export function paint({ width, height, colors, mode, axis, max }) {
  const pixels = new Uint8ClampedArray(width * height * 4);
  for (let x = 0; x < width; x++) {
    const point = column(colors, (x + .5) / width);
    for (let y = 0; y < height; y++) {
      point[axis] = max * (1 - y / (height - 1));
      const xyz = mode === "oklch"
        ? OKLab_to_XYZ(OKLCH_to_OKLab([point[0] / 100, point[1], point[2]]))
        : D50_to_D65(Lab_to_XYZ(LCH_to_Lab(point)));
      const rgb = gam_sRGB(XYZ_to_lin_sRGB(xyz));
      if (rgb.some(v => v < -0.000005 || v > 1.000005)) continue;
      const offset = (y * width + x) * 4;
      for (let k = 0; k < 3; k++) pixels[offset + k] = rgb[k] * 255;
      pixels[offset + 3] = 255;
    }
  }
  return pixels;
}
