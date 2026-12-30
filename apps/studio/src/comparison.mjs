import { compareContrast } from "@stylos/engine";

export function settings(before, after, path = []) {
  if (before === after) return [];
  const object = value => value !== null && typeof value === "object";
  if (object(before) || object(after)) {
    if (Array.isArray(before) || Array.isArray(after)) {
      if (JSON.stringify(before) === JSON.stringify(after)) return [];
      if (![before, after].some(items => Array.isArray(items) && items.some(object))) {
        return [{ path, before, after }];
      }
    }
    if ((object(before) || before === undefined) && (object(after) || after === undefined)) {
      const keys = new Set([...Object.keys(before ?? {}), ...Object.keys(after ?? {})]);
      if (!keys.size && object(before) && object(after)) return [];
      if (keys.size) return [...keys].flatMap(key => settings(before?.[key], after?.[key], [...path, key]));
    }
  }
  return [{ path, before, after }];
}

export function display(value) {
  if (value === undefined) return "Default";
  if (Array.isArray(value)) return value.join(", ");
  if (typeof value === "number") return String(Number(value.toFixed(4)));
  return typeof value === "string" ? value : JSON.stringify(value);
}

export function impact(tools, before, after, policy) {
  const { engine, resolve } = tools;
  const { changes, coverage } = engine.queries(resolve(before).system, { policy }).compare(resolve(after).system);
  const components = new Set();
  const groups = new Map();
  for (const change of changes) {
    const node = change.after ?? change.before;
    if (node.component) components.add(node.component);
    if (!groups.has(node.kind)) groups.set(node.kind, []);
    groups.get(node.kind).push(change);
  }
  const checks = compareContrast(engine.analyze(before, policy).results, engine.analyze(after, policy).results);
  return {
    groups: [...groups], components: [...components].sort(), coverage,
    values: changes.filter(c => c.kinds.some(k => k !== "binding")).length,
    bindings: changes.filter(c => c.kinds.includes("binding")).length,
    added: checks.filter(c => c.change === "new"), fixed: checks.filter(c => c.change === "fixed"),
  };
}
