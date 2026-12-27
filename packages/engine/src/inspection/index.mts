import type { ResolvedSystem, SystemDefinition } from "../index.mts";
import type { Mode } from "../colors.mts";
import type { ContrastInput } from "../colors/contrast.mts";
import { analyzeContrast, contrastAction, contrastAddress, defaultContrastPolicy, validateContrastPolicy } from "../colors/diagnostics.mts";
import type { ContrastPolicy } from "../colors/diagnostics.mts";
import { addColors, addFoundations, colorId } from "./colors.mts";
import { normalShadow } from "../families.mts";
import { addGeometry } from "./geometry.mts";
import { differences, Graph } from "./graph.mts";

export interface QueryOptions {
  policy?: ContrastPolicy;
  backdrop?: Partial<Record<Mode, ContrastInput>>;
}

function addChecks(graph: Graph, system: ResolvedSystem, definition: SystemDefinition, options: QueryOptions) {
  const policy = options.policy ?? defaultContrastPolicy;
  validateContrastPolicy(policy);
  const results = analyzeContrast(system, definition.contrast, options.backdrop);
  for (const result of results) {
    const { component, mode, sizes, ink, surface, ratio, checks, textRow, weightRef } = result;
    const context = { ...result.at, mode, part: result.part };
    const details = component ? { component, context } : { context };
    const sources: string[] = [];
    // A component use can span multiple text thresholds. Its colour identity
    // stays the same when a size crosses the threshold.
    for (const [side, path] of [["ink", ink], ["surface", surface]] as const) {
      if (!path) continue;
      const source = path.startsWith("#") ? null : colorId(mode, path);
      if (component) {
        const use = `${mode}/use/${contrastAddress(result)}/${side}`;
        if (!graph.nodes.has(use)) {
          const value = source ? graph.get(source).value : { hex: path, alpha: 1 };
          graph.add(use, "use", value, source ? [source] : [], details);
        }
        sources.push(use);
      } else if (source) sources.push(source);
    }
    const backdrop = options.backdrop?.[mode];
    if (result.background.layer.alpha < 1 && typeof backdrop === "string" && !backdrop.startsWith("#")) {
      sources.push(colorId(mode, backdrop));
    }
    if (textRow && sizes.length) {
      for (const cell of sizes) sources.push(`${cell}/row/${textRow}`);
      if (weightRef) sources.push(weightRef);
    }
    const target = `contrast/${result.id}`;
    graph.add(target, "contrast", { ratio, sizes, checks }, sources, details);
    for (const check of checks) {
      if (check.status === "pass") continue;
      graph.report({
        id: `${target}/${check.level}`, target,
        code: check.status === "requires-context" ? "requires-context" : "contrast",
        actual: { ratio, status: check.status, sizes }, expected: { level: check.level, minimum: check.minimum },
        source: check.source, action: contrastAction(check, policy),
      });
    }
  }
}

function index(definition: SystemDefinition, system: ResolvedSystem, options: QueryOptions) {
  if (system.system.build !== definition.system.build || system.system.version !== definition.system.version) {
    throw new Error("Inspection requires the same Stylos release build.");
  }
  const graph = new Graph();
  addColors(graph, system);
  addFoundations(graph, system);
  addGeometry(graph, system, definition.geometry);
  for (const [family, rule] of Object.entries(definition.families)) {
    if (!rule.field && !rule.button) continue;
    for (const [component, member] of Object.entries(rule.members)) {
      if (!member.model) continue;
      const variants = member.model.axes.variant?.values ?? [""];
      for (const variant of variants) {
        const elevation = rule.field ? rule.field.rows["default/off"].shadow :
          rule.button!.rows[`${variant}/${member.model.axes.tone.initial}/default`].shadow;
        const shadow = normalShadow(elevation, system.families[family].shadow);
        const sources = elevation ? [`families/${family}/shadow`] : [];
        if (shadow) sources.push(`light/effect/${shadow}`, `dark/effect/${shadow}`);
        const path = variant ? `${component}/${variant}` : component;
        graph.add(`component/${path}/shadow`, "component", shadow, sources, { component });
      }
    }
  }
  addChecks(graph, system, definition, options);
  graph.checkLinks();
  return graph;
}

/** Index only when requested. A session owns its observations and compares
 * other snapshots under the same policy and background. */
export function queriesFor(definition: SystemDefinition, system: ResolvedSystem, options: QueryOptions = {}) {
  const settings = structuredClone(options);
  const graph = index(definition, system, settings);
  const coverage = {
    partial: true as const,
    colorComponents: [...new Set(definition.contrast.pairs.flatMap(pair => pair.component ? [pair.component] : []))].sort(),
    geometryFamilies: Object.keys(system.geometry.bindings).sort(),
  };
  return {
    inspect: (id: string) => structuredClone({ node: graph.get(id), coverage }),
    trace: (id: string) => structuredClone({ nodes: graph.walk(id, false), coverage }),
    dependents: (id: string) => structuredClone({ nodes: graph.walk(id, true), coverage }),
    diagnose: () => structuredClone({ findings: [...graph.findings.values()], coverage }),
    compare: (after: ResolvedSystem) => structuredClone({
      ...differences(graph, index(definition, after, settings)), coverage,
    }),
  };
}
