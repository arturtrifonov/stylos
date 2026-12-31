import { type ApplyOptions, type Assets, type Library } from "./apply.mts";
import { conflict, distinct } from "./identity.mts";

/** Generator build for connected publications. */
declare const BUILD: string;

export type Role = "Foundations" | "Components";
type SetRecipe = Library["sets"][number];
type TemplateSizes = Record<string, { sizes: string[]; colors?: SetRecipe["colors"] }>;
type Binding = {
  role: Role; file: string; installation: string; modes: Record<string, string>;
  project?: Library["project"]; templateSizes?: TemplateSizes;
};
type Catalog = {
  name: string; publication: string;
  variables: Record<string, { key: string; type: VariableResolvedDataType }>;
  collections: Record<string, string>; styles: Record<string, string>;
};
export type Installation = {
  role: Role; publication: string; installation?: string; options: ApplyOptions; templateSizes?: TemplateSizes;
};

const BINDING = "stylosInstallation";
const CATALOG = "stylosFoundations";
const TRACK = "component:stylos/publication";
const emptyAssets = (): Assets => ({ variables: {}, styles: {}, collections: new Map() });

export function bindingOf(api: PluginAPI): Binding | undefined {
  const raw = api.root.getPluginData(BINDING);
  if (!raw) return;
  const binding: Binding = JSON.parse(raw);
  if (!binding?.file || !binding.installation || !["Foundations", "Components"].includes(binding.role)) conflict("installation");
  return binding;
}

export async function catalogs(api: PluginAPI): Promise<Record<string, Catalog>> {
  return (await api.clientStorage.getAsync(CATALOG)) ?? {};
}

export async function refreshFoundationsName(api: PluginAPI, binding: Binding) {
  const entries = await catalogs(api);
  const entry = entries[binding.file];
  if (!entry || entry.name === api.root.name) return;
  // Duplicate preserves the original stamp until the first installation.
  if (await fileIdentity(api, "Foundations") !== binding.file) return;
  entry.name = api.root.name;
  await api.clientStorage.setAsync(CATALOG, entries);
}

export async function foundationsChoices(api: PluginAPI) {
  const entries = await catalogs(api);
  const names = new Map<string, string>();
  // Figma lists only enabled libraries. Import by key works without enabling one.
  try {
    for (const collection of await api.teamLibrary.getAvailableLibraryVariableCollectionsAsync()) {
      names.set(collection.key, collection.libraryName);
    }
  } catch {
    // An unavailable list must not block verification of a published key.
  }
  return Object.entries(entries).map(([id, catalog]) => {
    const key = catalog.collections.component;
    const live = key && names.get(key);
    const name = live || `${catalog.name} (last seen)`;
    return { id, name, template: catalog.publication.startsWith("template ") };
  });
}

// Both keys are local to the destination after Duplicate. Do not rely on the
// optional fileKey permission or on the mutable display name of the file.
export async function fileIdentity(api: PluginAPI, role: Role) {
  if (role === "Foundations") {
    const variables = await api.variables.getLocalVariablesAsync();
    return variables.find(v => v.name === "stylos/publication" && v.getPluginData("stylosKey"))?.key;
  }
  const sets = new Map<string, string>();
  for (const page of api.root.children) {
    if (!page.getPluginData("stylosKey")) continue;
    await page.loadAsync();
    for (const set of page.children) {
      if (set.type !== "COMPONENT_SET") continue;
      const raw = set.getPluginData("stylosKey");
      if (!raw) continue;
      const { key } = JSON.parse(raw);
      if (!key || sets.has(key)) conflict("component set");
      sets.set(key, set.key);
    }
  }
  const first = [...sets.keys()].sort()[0];
  return first && sets.get(first);
}

// The first installation must also rebind any sizes retired by the target
// project. Later comparisons leave these variants in place for existing users.
function sizesOf(library: Library): TemplateSizes {
  const result: TemplateSizes = {};
  for (const set of library.sets) {
    if (!set.axes.size) continue;
    const colors = set.colorsBy.includes("size") ? set.colors : undefined;
    result[set.name] = { sizes: set.axes.size, colors };
  }
  return result;
}

export function sections(library: Library, { role, publication, templateSizes }: Installation): Library {
  if (role === "Components") {
    // One placeholder and the marks used by the shipped recipes.
    const icons: Library["icons"] = {};
    for (const name of ["add", "check", "error", "warning", "check_circle", "close", "arrow_drop_down"]) {
      const path = library.icons[name];
      if (!path) conflict("missing mark " + name);
      icons[name] = path;
    }
    const sets = library.sets.map(set => {
      const retired = templateSizes?.[set.name];
      if (!retired || !set.axes.size) return set;
      const size = [...new Set([...set.axes.size, ...retired.sizes])];
      return { ...set, axes: { ...set.axes, size }, colors: { ...retired.colors, ...set.colors } };
    });
    return { ...library, sets, collections: {}, shadows: {}, icons };
  }
  const component = library.collections.component;
  if (!component) conflict("component variables");
  const variables = { ...component.variables, "stylos/publication": { values: [publication], scopes: [] } };
  return { ...library, collections: { ...library.collections, component: { ...component, variables } }, sets: [], icons: {} };
}

// Component recipes bind these public variables. Palette and density aliases
// stay in Foundations, including the private scale they depend on.
function dependencies(library: Library) {
  const names = [TRACK];
  for (const name of ["color", "component", "size", "radius", "border", "font"]) {
    const collection = library.collections[name];
    if (!collection || collection.hidden) conflict(name);
    for (const token of Object.keys(collection.variables)) names.push(name + ":" + token);
  }
  return names;
}

function catalogOf(api: PluginAPI, library: Library, assets: Assets, publication: string) {
  const catalog: Catalog = { name: api.root.name, publication, variables: {}, collections: {}, styles: {} };
  const keys: string[] = [];
  for (const name of dependencies(library)) {
    const variable = assets.variables[name];
    if (!variable?.key || variable.hiddenFromPublishing) conflict(name);
    keys.push(variable.key);
    catalog.variables[name] = { key: variable.key, type: variable.resolvedType };
  }
  for (const [name, collection] of assets.collections) catalog.collections[name] = collection.key;
  for (const [name, style] of Object.entries(assets.styles)) {
    if (!style.key) conflict(name);
    keys.push(style.key);
    catalog.styles[name] = style.key;
  }
  distinct(keys, "Foundations keys");
  return catalog;
}

async function publishedAssets(api: PluginAPI, library: Library, installation: string, publication: string) {
  const catalog = (await catalogs(api))[installation];
  if (!catalog || catalog.publication !== publication || catalog.variables[TRACK]?.key !== installation) {
    throw new Error("Open the matching Foundations copy, compare this revision and publish it first.");
  }
  const remote = emptyAssets();
  const names = dependencies(library);
  const shadows = Object.keys(library.shadows);
  distinct([...names.map(name => catalog.variables[name]?.key ?? ""), ...shadows.map(name => catalog.styles[name] ?? "")], "published keys");
  const load = async (name: string) => {
    const ref = catalog.variables[name];
    if (!ref) conflict(name);
    const variable = await api.variables.importVariableByKeyAsync(ref.key);
    const group = name.split(":")[0] ?? "";
    if (!variable.remote || variable.key !== ref.key || variable.resolvedType !== ref.type ||
        variable.name !== name.slice(group.length + 1)) conflict(name);
    const collection = remote.collections.get(group) ?? await api.variables.getVariableCollectionByIdAsync(variable.variableCollectionId);
    if (!collection || collection.id !== variable.variableCollectionId || collection.key !== catalog.collections[group]) conflict(group);
    remote.collections.set(group, collection);
    remote.variables[name] = variable;
    return variable;
  };
  try {
    const marker = await load(TRACK);
    if (Object.values(marker.valuesByMode)[0] !== publication) throw new Error("Publication mismatch");
    for (let i = 1; i < names.length; i += 16) await Promise.all(names.slice(i, i + 16).map(load));
    for (const [name, collection] of remote.collections) {
      distinct(collection.modes.map(mode => mode.name), name);
      for (const mode of library.collections[name]?.modes ?? []) {
        if (!collection.modes.some(item => item.name === mode)) conflict(name + " / " + mode);
      }
    }
    for (const name of shadows) {
      const key = catalog.styles[name];
      if (!key) conflict(name);
      const style = await api.importStyleByKeyAsync(key);
      if (!style.remote || style.type !== "EFFECT" || style.key !== key || style.name !== name) conflict(name);
      remote.styles[name] = style;
    }
  } catch {
    throw new Error("Cannot verify published Foundations. Publish the entire matching revision and check library access.");
  }
  return remote;
}

async function hasContent(api: PluginAPI) {
  for (const page of api.root.children) {
    await page.loadAsync();
    if (page.children.length) return true;
  }
  return false;
}

export async function prepareInstallation(api: PluginAPI, library: Library, role: Role, installation?: string) {
  const current = bindingOf(api);
  if (role === "Foundations" && installation) conflict("unexpected dependency");
  if (role !== "Foundations" && role !== "Components") conflict("file role");
  if (current && current.role !== role) conflict("file role");
  const project = library.project;
  const file = await fileIdentity(api, role);
  const copy = !!current && current.file !== file;
  if (current && !file) conflict("missing file identity");
  if (project) {
    if (!current || (!current.project && !copy)) throw new Error("Duplicate the default template and open its copy.");
    if (current.project && (copy || current.project.projectId !== project.projectId)) conflict("project or installation");
  } else if (current?.project || copy || (!current && (file || await hasContent(api) ||
    (await api.variables.getLocalVariableCollectionsAsync()).length || (await api.getLocalEffectStylesAsync()).length))) {
    throw new Error("Prepare a template only in an empty source file or its original.");
  }
  const publication = project ? JSON.stringify([project.projectId, project.revision, project.build]) : "template " + BUILD;
  const options: ApplyOptions = { adopt: false, copy };
  if (role === "Foundations") options.capture = emptyAssets();
  else {
    if (!installation || (current && !copy && current.installation !== installation)) conflict("selected Foundations");
    options.remote = await publishedAssets(api, library, installation, publication);
    options.remote.sourceModes = {};
    for (const [name, id] of Object.entries(current?.modes ?? {})) {
      if (id === options.remote.collections.get(name)?.id) continue;
      const previous = await api.variables.getVariableCollectionByIdAsync(id);
      if (previous) options.remote.sourceModes[name] = previous;
    }
  }
  return { role, installation, options, publication, templateSizes: copy ? current?.templateSizes : undefined };
}

export async function recordInstallation(api: PluginAPI, library: Library, setup: Installation) {
  const { role, options, publication } = setup;
  const file = await fileIdentity(api, role);
  if (!file) conflict("destination file");
  const modes: Record<string, string> = {};
  if (options.capture) {
    const catalog = catalogOf(api, library, options.capture, publication);
    await api.clientStorage.setAsync(CATALOG, { ...await catalogs(api), [file]: catalog });
  }
  if (options.remote) for (const set of library.sets) {
    if (!set.mode) continue;
    const collection = options.remote.collections.get(set.mode.collection);
    if (!collection) conflict(set.mode.collection);
    modes[set.mode.collection] = collection.id;
  }
  const binding: Binding = { file, role, installation: setup.installation ?? file, project: library.project, modes };
  if (!library.project && options.remote) binding.templateSizes = sizesOf(library);
  const value = JSON.stringify(binding);
  if (api.root.getPluginData(BINDING) !== value) api.root.setPluginData(BINDING, value);
}
