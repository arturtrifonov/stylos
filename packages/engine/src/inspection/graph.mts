/** A query graph is local to one snapshot. Public results are detached plain data. */
export interface InspectionNode {
  id: string;
  kind: "setting" | "palette" | "coordinate" | "template" | "role" | "opacity" | "foundation"
    | "effect" | "geometry" | "component" | "use" | "contrast";
  value: unknown;
  sources: string[];
  binding?: string | number;
  component?: string;
  context?: Record<string, string>;
}

export interface Finding {
  id: string;
  target: string;
  code: "missing-reference" | "cycle" | "out-of-gamut" | "geometry" | "contrast" | "requires-context";
  actual: unknown;
  expected: unknown;
  action: "block" | "warn" | "off";
  source?: string;
}

export class Graph {
  nodes = new Map<string, InspectionNode>();
  reverse = new Map<string, string[]>();
  findings = new Map<string, Finding>();

  add(id: string, kind: InspectionNode["kind"], value: unknown, sources: string[] = [],
    details: Pick<InspectionNode, "binding" | "component" | "context"> = {}) {
    if (this.nodes.has(id)) throw new Error(`Duplicate inspection address: ${id}.`);
    const unique = [...new Set(sources)];
    this.nodes.set(id, { id, kind, value, sources: unique, ...details });
    for (const source of unique) {
      if (!this.reverse.has(source)) this.reverse.set(source, []);
      this.reverse.get(source)!.push(id);
    }
  }

  report(finding: Finding) {
    this.findings.set(finding.id, finding);
  }

  checkLinks() {
    const done = new Set<string>();
    const path: string[] = [];
    const visit = (id: string) => {
      if (done.has(id)) return;
      path.push(id);
      for (const source of this.nodes.get(id)!.sources) {
        if (!this.nodes.has(source)) {
          this.report({ id: `missing/${id}/${source}`, target: id, code: "missing-reference",
            actual: source, expected: "existing source", action: "block" });
        } else if (path.includes(source)) {
          this.report({ id: `cycle/${id}/${source}`, target: id, code: "cycle",
            actual: [...path.slice(path.indexOf(source)), source], expected: "acyclic references", action: "block" });
        } else visit(source);
      }
      path.pop();
      done.add(id);
    };
    for (const id of this.nodes.keys()) visit(id);
  }

  get(id: string) {
    const node = this.nodes.get(id);
    if (!node) throw new Error(`Unknown inspection address: ${id}.`);
    return node;
  }

  walk(id: string, reverse: boolean) {
    const queue = new Set([this.get(id).id]);
    const nodes = [];
    for (const key of queue) {
      const node = this.nodes.get(key);
      if (!node) continue; // Missing edges are still visible on the referring node.
      nodes.push(node);
      for (const next of reverse ? this.reverse.get(key) ?? [] : node.sources) queue.add(next);
    }
    return nodes;
  }
}

// JSON records can cross a transport that reorders their keys. Array order is meaningful.
function equal(a: unknown, b: unknown): boolean {
  if (a === b) return true;
  if (!a || !b || typeof a !== "object" || typeof b !== "object" || Array.isArray(a) !== Array.isArray(b)) return false;
  return Object.keys(a).length === Object.keys(b).length &&
    Object.entries(a).every(([key, value]) => Object.hasOwn(b, key) && equal(value, (b as Record<string, unknown>)[key]));
}

export function differences(before: Graph, after: Graph) {
  const changes = [];
  for (const id of new Set([...before.nodes.keys(), ...after.nodes.keys()])) {
    const left = before.nodes.get(id) ?? null;
    const right = after.nodes.get(id) ?? null;
    const kinds: ("added" | "removed" | "value" | "binding")[] = [];
    if (!left || !right) kinds.push(left ? "removed" : "added");
    else {
      if (!equal(left.value, right.value)) kinds.push("value");
      if (left.binding !== right.binding || !equal(left.sources, right.sources)) kinds.push("binding");
    }
    if (kinds.length) changes.push({ id, kinds, before: left, after: right });
  }
  const diagnostics = [];
  for (const id of new Set([...before.findings.keys(), ...after.findings.keys()])) {
    const left = before.findings.get(id) ?? null;
    const right = after.findings.get(id) ?? null;
    if (!equal(left, right)) diagnostics.push({ id, before: left, after: right });
  }
  return { changes, diagnostics };
}
