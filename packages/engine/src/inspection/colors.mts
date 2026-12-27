import type { ResolvedSystem } from "../index.mts";
import { MODES } from "../colors.mts";
import type { Mode } from "../colors.mts";
import { inMode } from "../colors/semantics.mts";
import type { ResolvedColor } from "../colors/semantics.mts";
import { projectColor } from "../colors/math.mts";
import type { Graph } from "./graph.mts";

export const colorId = (mode: Mode, path: string) =>
  `${mode}/${path.startsWith("palette/") ? path : "color/" + path}`;

function addRole(graph: Graph, system: ResolvedSystem, path: string, role: ResolvedColor, mode: Mode) {
  const sources = [`${mode}/${role.ref}`];
  if (role.template) {
    const id = `${mode}/template/${role.template}`;
    if (!graph.nodes.has(id)) {
      graph.add(id, "template", system.semantics.specialScale[role.template][mode],
        role.tone ? [`${mode}/tone/${role.tone}`] : [], { binding: role.binding });
    }
    sources.push(id);
  } else if (role.tone) sources.push(`${mode}/tone/${role.tone}`);
  if (Object.hasOwn(system.colors.opacity, path)) {
    const id = `${mode}/opacity/${path}`;
    graph.add(id, "opacity", role.alpha, [], { binding: system.colors.opacity[path][mode] });
    sources.push(id);
  }
  graph.add(colorId(mode, path), "role", { hex: role.value, alpha: role.alpha }, sources, {
    binding: role.binding, ...(role.recorded && { context: { origin: "recorded" } }),
  });
}

export function addColors(graph: Graph, system: ResolvedSystem) {
  for (const mode of MODES) {
    for (const [name, tone] of Object.entries(system.setting.tones)) {
      graph.add(`${mode}/tone/${name}`, "setting", inMode(tone, mode));
    }
    for (const [path, pair] of Object.entries(system.colors.palette)) {
      const id = `${mode}/palette/${path}`;
      const coordinate = system.colors.coordinates[`${mode}:${path}`];
      const sources = [];
      if (coordinate) {
        const input = `${mode}/coordinate/${path}`;
        graph.add(input, "coordinate", structuredClone(coordinate));
        sources.push(input);
        if (!projectColor(coordinate).inGamut) {
          graph.report({ id: `gamut/${id}`, target: id, code: "out-of-gamut", action: "warn",
            actual: { coordinate: structuredClone(coordinate), hex: pair[mode] }, expected: "sRGB" });
        }
      }
      graph.add(id, "palette", pair[mode], sources);
    }
    for (const [path, pair] of Object.entries(system.semantics.roles)) addRole(graph, system, path, pair[mode], mode);
    addRole(graph, system, "focus/primary", system.semantics.focus[mode], mode);
  }
}

export function addFoundations(graph: Graph, system: ResolvedSystem) {
  graph.add("corners/scale", "setting", system.corners.scale);
  for (const [group, tokens] of Object.entries(system.foundations)) {
    for (const [name, token] of Object.entries(tokens)) {
      const id = `${group}/${name}`;
      if (token.ref?.startsWith("color/")) {
        for (const mode of MODES) {
          const ref = `${mode}/${token.ref}`;
          graph.add(`${mode}/${id}`, "foundation", graph.nodes.get(ref)?.value ?? null, [ref]);
        }
      } else if (group === "radius" && name !== "zero" && name !== "round") {
        graph.add(id, "foundation", token.value, ["corners/scale"]);
      } else graph.add(id, "foundation", structuredClone(token.value ?? null), token.ref ? [token.ref] : []);
    }
  }
  for (const layer of system.surfaceMotion?.layers ?? []) {
    graph.add(`motion/surface/layer-${layer.level}`, "effect",
      { scale: layer.scale, shift: graph.nodes.get(layer.shift)?.value ?? null }, [layer.shift]);
  }
  for (const mode of MODES) {
    for (const { level, layers } of system.effects.elevations) {
      const sources: string[] = [];
      const values = layers.map(({ sourceLevel, color, x, y, blur, spread }) => {
        const ref = `${mode}/${color.ref}`;
        sources.push(ref, `effect/shadow/elevation/level-${sourceLevel}`, `effect/shadow/spread/level-${sourceLevel}`);
        return { x, y, blur, spread, color: graph.nodes.get(ref)?.value ?? null };
      });
      graph.add(`${mode}/effect/elevation/${level}`, "effect", values, sources);
    }
    for (const [name, style] of Object.entries(system.effects.styles)) {
      const sources: string[] = [];
      const values = style.layers.map(({ x, y, blur, spread, color }) => {
        const ref = "ref" in color ? `${mode}/${color.ref}`
          : color.variable === "focus/primary" ? colorId(mode, color.variable) : null;
        if (ref) sources.push(ref);
        return { x, y, blur, spread, color: ref ? graph.nodes.get(ref)?.value ?? null
          : "values" in color ? structuredClone(color.values[mode]) : null };
      });
      graph.add(`${mode}/effect/${name}`, "effect", values, sources);
    }
  }
}
