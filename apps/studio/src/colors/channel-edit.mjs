import { rgbFromHex, toCoordinate } from "@stylos/engine";
import { sample } from "./gamut.mjs";

export function channels(space) {
  return [
    { name:"Lightness", max:100, step:0.5, precision:2 },
    { name:"Chroma", ...space === "oklch" ? { max:0.33, step:0.005, precision:3 } : { max:134, step:0.5, precision:2 } },
    { name:"Hue", max:360, step:0.5, precision:2 },
  ];
}

export function coordinate(colors, mode, path, space) {
  return toCoordinate(colors.coordinates[mode + ":" + path] ?? rgbFromHex(colors.palette[path][mode]), space);
}

// A hue slice may have several separate runs. Walk from the grab point,
// then refine the first crossing on its displayable side. Cache the walk
// for the duration of a gesture, independently in each direction.
export function gamutLimit({ lch, space }, axis, wrap = false) {
  const start = lch[axis];
  const { max } = channels(space)[axis];
  const point = [...lch];
  const normalize = v => wrap && (v < 0 || v > 360) ? (v % 360 + 360) % 360 : v;
  const fits = v => {
    point[axis] = normalize(v);
    return sample(space, point) !== null;
  };
  const stride = max / 1024;
  const inside = fits(start);
  const runs = [{ last:start }, { last:start }];
  return (value, direct = false) => {
    const goal = wrap ? value : Math.min(max, Math.max(0, value));
    if (goal === start) return start;
    if ((direct || !inside) && fits(goal)) return normalize(goal);
    if (!inside) {
      // Enabling the switch never rewrites an existing draft. For an
      // unavailable starting value, find the closest legal stop on edit.
      for (let j = 1; j <= 1024; j++) {
        for (const sign of [-1, 1]) {
          const v = Math.max(0, Math.min(max, normalize(goal) + sign * j * stride));
          if (fits(v)) return v;
        }
      }
      return start;
    }
    const sign = Math.sign(goal - start);
    const run = runs[sign > 0 ? 1 : 0];
    while (!run.done && (goal - run.last) * sign > 0) {
      const probe = Math.abs(goal - run.last) <= stride ? goal : run.last + sign * stride;
      if (fits(probe)) {
        run.last = probe;
      } else {
        let outside = probe;
        for (let n = 0; n < 20; n++) {
          const mid = (run.last + outside) / 2;
          if (fits(mid)) run.last = mid;
          else outside = mid;
        }
        run.done = true;
      }
    }
    const accepted = (goal - run.last) * sign > 0 ? run.last : goal;
    return normalize(accepted);
  };
}

// Studio previews every move against the same committed configuration.
// With the lock enabled, different swatches can hit different limits.
export function channelEdit(engine, { space, mode, modes, hue, steps, row, locked, axis, index, direct }) {
  const channel = channels(space)[axis].name.toLowerCase();
  const path = n => hue + "/" + n;
  const source = path(steps[index]);
  const target = row ? { kind:"rows", hues:[hue] } : { kind:"paths", paths:[source] };
  const limits = new Map();
  return (config, number) => {
    const delta = number - coordinate(config.colors, mode, source, space).lch[axis];
    if (!locked) {
      const operation = { kind:row ? "shift" : "set", channel, space, value:row ? delta : number };
      return engine.editPalette(config, { kind:"edit", modes, target, operation }).configuration;
    }
    let next = config;
    for (const theme of modes) {
      function stop(n) {
        const key = theme + ":" + n;
        const original = coordinate(config.colors, theme, path(n), space);
        if (!limits.has(key)) limits.set(key, gamutLimit(original, axis, row && axis === 2));
        return limits.get(key)(row ? original.lch[axis] + delta : number, direct);
      }
      const operation = row
        ? { kind:"curve", operation:"set", channel, space, points:steps.map(n => [Number(n), stop(n)]) }
        : { kind:"set", channel, space, value:stop(steps[index]) };
      const result = engine.editPalette(next, { kind:"edit", modes:[theme], target, operation });
      if (result.outOfGamut.length) throw new Error("No displayable change at this position.");
      next = result.configuration;
    }
    return next;
  };
}
