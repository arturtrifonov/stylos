// The contract owns keys. Figma owns IDs. Keep the correspondence in the generated file.
type IdentityTarget = Pick<PluginDataMixin, "getPluginData" | "setPluginData"> & { id: string; name: string };
type Choices = Record<string, string>;
type IdentityReport = { linked: string[]; retained: string[] };

export function figmaKey(component: string, choices: Choices) {
  return JSON.stringify([component, Object.keys(choices).sort().map(axis => [axis, choices[axis]])]);
}

export function conflict(where: string): never {
  throw new Error(`Figma identity conflict at ${where}. Resolve the duplicate or incompatible identity before updating.`);
}

export function distinct(keys: string[], where: string) {
  if (new Set(keys).size !== keys.length || keys.some(key => !key?.trim())) conflict(where);
}

const STAMP = "stylosKey";

/** One namespace per parent. An instance's descendants belong to its main component. */
export function identities(write: boolean, adopt: boolean, report: IdentityReport, keep: (same: boolean, what: string, fix: () => void) => unknown, copy = false) {
  function index<T extends IdentityTarget>(items: readonly T[], where: string, describe = (name: string) => `${where} / ${name}`) {
    const known = new Map<string, T>();
    const names = new Map<string, T[]>();
    const used = new Set<string>();
    for (const item of items) {
      const raw = item.getPluginData(STAMP);
      if (raw) {
        const stamp = JSON.parse(raw);
        if (!stamp?.key || (!copy && stamp.id !== item.id) || known.has(stamp.key)) conflict(`${where} / ${item.name} (copied key)`);
        if (copy && write && stamp.id !== item.id) item.setPluginData(STAMP, JSON.stringify({ key: stamp.key, id: item.id }));
        known.set(stamp.key, item);
      }
      names.set(item.name, [...(names.get(item.name) ?? []), item]);
    }
    const remember = (item: T, key: string) => {
      if (write) item.setPluginData(STAMP, JSON.stringify({ key, id: item.id }));
      return item;
    };
    const find = (key: string, name: string, kind?: string, legacy = name) => {
      if (used.has(key)) conflict(`${where} / ${name}`);
      used.add(key);
      const saved = known.get(key);
      const matches = names.get(saved ? name : legacy) ?? [];
      const item = saved ?? matches[0];
      if (matches.length > 1 || matches.some(other => other !== item) ||
        (names.get(name) ?? []).some(other => other !== item)) conflict(`${where} / ${name}`);
      if (!item) return;
      if (kind && (item as IdentityTarget & { type?: string }).type !== kind) conflict(`${where} / ${name} (${kind})`);
      if (!saved) {
        if (!adopt || item.getPluginData(STAMP)) conflict(`${where} / ${name}`);
        report.linked.push(`${where} / ${legacy}`);
        remember(item, key);
      }
      if (item.name !== name) keep(false, `${item.name} → ${name}`, () => { item.name = name; });
      return item;
    };
    const finish = () => {
      for (const [key, node] of known) if (!used.has(key)) report.retained.push(describe(node.name));
    };
    const retired = (item: T) => [...known].some(([key, node]) => !used.has(key) && node.id === item.id);
    return { find, remember, finish, retired };
  }

  // Modes and properties have no plugin data of their own. The suffix survives a property rename.
  function members(owner: IdentityTarget, field: string, entries: { name: string; id: string }[]) {
    const raw = owner.getPluginData(field);
    const original = new Map<string, string>(raw ? JSON.parse(raw) : []);
    const saved = copy ? new Map<string, string>() : original;
    // A project may omit a template mode now and restore it in a later revision.
    if (copy && field === "stylosModes") {
      distinct(entries.map(entry => entry.name), owner.name);
      for (const entry of entries) if (original.has(entry.name)) saved.set(entry.name, entry.id);
      if (write) owner.setPluginData(field, JSON.stringify([...saved]));
    }
    const used = new Set<string>();
    const find = (key: string, name: string) => {
      const id = saved.get(key);
      const matches = entries.filter(entry => entry.name === name || (!id && entry.name === key));
      const entry = id ? entries.find(entry => entry.id === id) : matches[0];
      if (matches.some(other => other !== entry) || (entry && !id && [...saved.values()].includes(entry.id))) conflict(`${owner.name} / ${name}`);
      used.add(key);
      if (entry && !id && !adopt && !copy) conflict(`${owner.name} / ${name}`);
      if (entry && !id) report.linked.push(`${owner.name} / ${name}`);
      return entry;
    };
    const save = (key: string, id: string) => {
      if (write && saved.get(key) !== id) {
        saved.set(key, id);
        owner.setPluginData(field, JSON.stringify([...saved]));
      }
    };
    const finish = () => {
      for (const [key, id] of saved) if (!used.has(key) && entries.some(entry => entry.id === id)) {
        report.retained.push(field === "stylosModes" ? `${owner.name}: mode ${key}` : `${owner.name} / ${key}`);
      }
    };
    return { find, save, finish };
  }
  return { index, members };
}
