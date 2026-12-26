// Adapted from the Huetone maths previously used by the draft reader.
// Keep the original LCH point separate from its displayable sRGB projection.
import {
  D65_to_D50, D50_to_D65, Lab_to_LCH, Lab_to_XYZ, LCH_to_Lab, XYZ_to_Lab,
  OKLab_to_OKLCH, OKLab_to_XYZ, OKLCH_to_OKLab, XYZ_to_OKLab,
  gam_sRGB, lin_sRGB, lin_sRGB_to_XYZ, XYZ_to_lin_sRGB,
} from "./vendor/conversions.mjs";

/** Encoded sRGB channels and unassociated opacity, all in [0, 1]. */
export type RGB = [number, number, number];
export interface ColorLayer { rgb: RGB; alpha: number }
export interface Coordinate {
  space: "oklch" | "cielch";
  /** Lightness in percent, chroma in the selected space, hue in degrees. */
  lch: [number, number, number];
}
export interface ProjectedColor extends ColorLayer {
  source: string | Coordinate;
  hex: string;
  inGamut: boolean;
}

const clamp = (x: number) => Math.min(1, Math.max(0, x));
const unit = (x: number) => Number.isFinite(x) && x >= 0 && x <= 1;

function checkRGB(rgb: RGB) {
  if (!Array.isArray(rgb) || rgb.length !== 3 || !unit(rgb[0]) || !unit(rgb[1]) || !unit(rgb[2])) {
    throw new Error("Expected three sRGB channels in [0, 1].");
  }
}

function checkAlpha(alpha: number) {
  if (!unit(alpha)) throw new Error("Opacity must be in [0, 1].");
}

export function checkCoordinate(point: Coordinate, key = "colour") {
  if (!point || !["oklch", "cielch"].includes(point.space) || !Array.isArray(point.lch) ||
    point.lch.length !== 3 || ![...point.lch].every(Number.isFinite)) throw new Error(`Invalid LCH coordinates: ${key}.`);
  const [l, c, h] = point.lch;
  if (l < 0 || l > 100 || c < 0 || c > (point.space === "oklch" ? 0.5 : 150) || h < 0 || h > 360) {
    throw new Error(`LCH coordinates out of range: ${key}.`);
  }
}

export function rgbFromHex(hex: string): RGB {
  if (typeof hex !== "string" || !/^#(?:[\da-f]{3}|[\da-f]{6})$/i.test(hex)) throw new Error("Expected #rgb or #rrggbb.");
  const digits = hex.length === 4 ? hex.slice(1).replace(/./g, "$&$&") : hex.slice(1);
  const channel = (offset: number) => parseInt(digits.slice(offset, offset + 2), 16) / 255;
  return [channel(0), channel(2), channel(4)];
}

export function hexFromRgb(rgb: RGB): string {
  checkRGB(rgb);
  return "#" + rgb.map(c => Math.round(c * 255).toString(16).padStart(2, "0")).join("");
}

export function toCoordinate(rgb: RGB, space: Coordinate["space"]): Coordinate {
  checkRGB(rgb);
  const xyz = lin_sRGB_to_XYZ(lin_sRGB(rgb));
  if (space !== "oklch" && space !== "cielch") throw new Error("Unknown colour space.");
  const [l, c, h] = space === "oklch"
    ? OKLab_to_OKLCH(XYZ_to_OKLab(xyz))
    : Lab_to_LCH(XYZ_to_Lab(D65_to_D50(xyz)));
  // Matrix round-off at white can put CIE L* just above 100. Achromatic
  // inputs also have no meaningful hue, so do not expose numerical noise.
  const lightness = Math.min(100, Math.max(0, space === "oklch" ? l * 100 : l));
  return { space, lch: rgb[0] === rgb[1] && rgb[1] === rgb[2] ? [lightness, 0, 0] : [lightness, c, h] };
}

function toSrgb(space: Coordinate["space"], l: number, c: number, h: number): RGB {
  const xyz = space === "oklch"
    ? OKLab_to_XYZ(OKLCH_to_OKLab([l / 100, c, h]))
    : D50_to_D65(Lab_to_XYZ(LCH_to_Lab([l, c, h])));
  return gam_sRGB(XYZ_to_lin_sRGB(xyz));
}

// Preserve the previous tolerance and stopping point so saved HEX previews
// stay valid, including colours on the gamut boundary.
const inSrgb = (rgb: RGB) => rgb.every(c => c >= -0.000005 && c <= 1.000005);

export function projectColor(source: Coordinate | string, alpha = 1): ProjectedColor {
  checkAlpha(alpha);
  if (typeof source === "string") {
    const rgb = rgbFromHex(source);
    return { source, rgb, hex: hexFromRgb(rgb), alpha, inGamut: true };
  }
  checkCoordinate(source);
  const [l, c, h] = source.lch;
  let sample = toSrgb(source.space, l, c, h);
  const inGamut = inSrgb(sample);
  if (!inGamut) {
    // Huetone's chroma search (Chris Lilley) holds lightness and hue fixed.
    let low = 0, high = c;
    while (high - low > 0.0001) {
      const mid = (low + high) / 2;
      sample = toSrgb(source.space, l, mid, h);
      if (inSrgb(sample)) low = mid;
      else high = mid;
    }
  }
  const rgb: RGB = [clamp(sample[0]), clamp(sample[1]), clamp(sample[2])];
  return { source: { space: source.space, lch: [l, c, h] }, rgb, hex: hexFromRgb(rgb), alpha, inGamut };
}

/** Source over backdrop in encoded sRGB. Keep partial opacity for the next layer. */
export function composite(foreground: ColorLayer, background: ColorLayer): ColorLayer {
  for (const layer of [foreground, background]) {
    checkRGB(layer.rgb);
    checkAlpha(layer.alpha);
  }
  const behind = background.alpha * (1 - foreground.alpha);
  const alpha = foreground.alpha + behind;
  if (alpha === 0) return { rgb: [0, 0, 0], alpha: 0 };
  const channel = (i: number) => clamp((foreground.rgb[i] * foreground.alpha + background.rgb[i] * behind) / alpha);
  return { rgb: [channel(0), channel(1), channel(2)], alpha };
}

/** Call with the visible colour after compositing over a known background. */
export function relativeLuminance(rgb: RGB): number {
  checkRGB(rgb);
  const [r, g, b] = lin_sRGB(rgb);
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
