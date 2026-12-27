import { paletteHues, validPath } from "../colors.mts";
import type { Mode, Palette } from "../colors.mts";
import type { Coordinate } from "./math.mts";

export function rampPaths(palette: Palette, hue: string) {
  return Object.keys(palette).filter(path => path.startsWith(`${hue}/`))
    .sort((a, b) => stepOf(a) - stepOf(b));
}

export const stepOf = (path: string) => Number(path.split("/")[1]);

export function addHue(palette: Palette, name: string, fromHue: string) {
  if (typeof name !== "string" || !/^[a-z][a-z0-9-]*$/.test(name) || name === "mono") {
    throw new Error("Use a hue name with lowercase letters, numbers and hyphens.");
  }
  if (paletteHues(palette).includes(name)) throw new Error("That hue already exists.");
  if (typeof fromHue !== "string" || fromHue === "mono" || !paletteHues(palette).includes(fromHue)) {
    throw new Error("Select a numbered ramp to duplicate.");
  }
  const paths = rampPaths(palette, fromHue);
  const result = structuredClone(palette);
  for (const path of paths) result[`${name}/${stepOf(path)}`] = { ...palette[path] };
  return result;
}

export function addStep(palette: Palette, step: string, valueFor: (hue: string, mode: Mode) => string) {
  if (!validPath(`custom/${step}`)) throw new Error("Use a numbered step from 25 to 975.");
  if (Object.keys(palette).some(path => stepOf(path) === Number(step))) throw new Error("That step already exists.");
  const result = structuredClone(palette);
  for (const hue of paletteHues(palette)) {
    if (hue !== "mono") result[`${hue}/${step}`] = { light: valueFor(hue, "light"), dark: valueFor(hue, "dark") };
  }
  return result;
}

export const wrapHue = (h: number) => h < 0 ? (h % 360 + 360) % 360 : h % 360;

export function interpolate(a: number, b: number, t: number, angle: boolean) {
  if (t === 0) return a;
  if (t === 1) return b;
  let delta = b - a;
  if (angle && Math.abs(delta) > 180) delta -= Math.sign(delta) * 360;
  const value = a + delta * t;
  return angle ? wrapHue(value) : value;
}

/** All numbered rows share the same steps. Interpolate by step number, not column index. */
export function insertBetween(a: Coordinate, b: Coordinate, t: number): Coordinate {
  const [l, c, h] = a.lch;
  const [l2, c2, h2] = b.lch;
  // A grey endpoint has no visible hue to carry into the transition.
  const hue = c === 0 ? h2 : c2 === 0 ? h : interpolate(h, h2, t, true);
  return { space: a.space, lch: [interpolate(l, l2, t, false), interpolate(c, c2, t, false), hue] };
}
