import { type Library } from "./apply.mts";
import { conflict } from "./identity.mts";

type SetRecipe = Library["sets"][number];
type TemplateSizes = Record<string, { sizes: string[]; colors?: SetRecipe["colors"] }>;
type Binding = {
  file: string;
  source: NonNullable<Library["project"]>;
  project?: Library["project"];
  templateSizes?: TemplateSizes;
};
export type Installation = {
  source: Binding["source"];
  copy: boolean;
  templateSizes?: TemplateSizes;
};

const BINDING = "stylosInstallation";

export function bindingOf(api: PluginAPI): Binding | undefined {
  const raw = api.root.getPluginData(BINDING);
  if (!raw) return;
  const binding: Binding = JSON.parse(raw);
  if (!binding?.file || binding.source?.projectId !== "stylos" || !binding.source.build ||
      !Number.isSafeInteger(binding.source.revision) || binding.source.revision < 1) conflict("single-file template");
  return binding;
}

// Duplicate preserves plugin data but assigns a new key to the local collection.
// This works before publication, without a fileKey permission or a public marker.
export async function fileIdentity(api: PluginAPI) {
  const collections = await api.variables.getLocalVariableCollectionsAsync();
  const anchors = collections.filter(item => {
    const raw = item.getPluginData("stylosKey");
    return raw && JSON.parse(raw).key === "component";
  });
  if (anchors.length !== 1 || !anchors[0]?.key) conflict("local component collection");
  return anchors[0].key;
}

// Visit even retired template variants once to adopt their copied layer IDs.
// Later comparisons leave them in place until the project restores these sizes.
function sizesOf(library: Library): TemplateSizes {
  const result: TemplateSizes = {};
  for (const set of library.sets) {
    if (!set.axes.size) continue;
    const colors = set.colorsBy.includes("size") ? set.colors : undefined;
    result[set.name] = { sizes: set.axes.size, colors };
  }
  return result;
}

export function installedLibrary(library: Library, { templateSizes }: Installation): Library {
  if (!library.collections.component) conflict("component variables");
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
  return { ...library, sets, icons };
}

async function hasContent(api: PluginAPI) {
  for (const page of api.root.children) {
    await page.loadAsync();
    if (page.children.length) return true;
  }
  return false;
}

export async function prepareInstallation(api: PluginAPI, library: Library, source?: Binding["source"]): Promise<Installation> {
  const current = bindingOf(api);
  const copy = !!current && current.file !== await fileIdentity(api);
  if (library.project) {
    if (!current || (!current.project && !copy)) throw new Error("Duplicate the default template and open its copy.");
    if (current.project && (copy || current.project.projectId !== library.project.projectId)) conflict("project or installation");
    return { source: current.source, copy, templateSizes: copy ? current.templateSizes : undefined };
  }
  if (!source || source.projectId !== "stylos" || !Number.isSafeInteger(source.revision) || source.revision < 1) {
    conflict("template source");
  }
  if (current?.project || copy || (!current && (await hasContent(api) ||
      (await api.variables.getLocalVariableCollectionsAsync()).length || (await api.getLocalEffectStylesAsync()).length))) {
    throw new Error("Prepare a template only in an empty source file or its original.");
  }
  return { source, copy: false };
}

export async function recordInstallation(api: PluginAPI, library: Library, setup: Installation) {
  const binding: Binding = { file: await fileIdentity(api), source: setup.source, project: library.project };
  if (!library.project) binding.templateSizes = sizesOf(library);
  api.root.setPluginData(BINDING, JSON.stringify(binding));
}
