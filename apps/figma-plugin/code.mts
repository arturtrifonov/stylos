// The plugin that makes the Stylos library in a Figma file, and updates it there. This half
// runs in the sandbox of Figma and has its Plugin API; ui.html is the panel, and the two
// talk by messages. tools/build-figma-plugin.mjs makes one file of this one and of the code
// that draws, and puts the release in RELEASE.
//
// A person chooses a library, sees what would change, and only then applies it.

import { bindingOf, catalogs, fileIdentity, prepareInstallation, recordInstallation, sections, type Installation, type Role } from "../../tools/figma/installation.mts";
import { applyLibrary, type Library, type Outcome, type Step } from "../../tools/figma/apply.mts";

/** The release of Stylos that the plugin was built from. */
declare const RELEASE: string;
/** Published generator identity. */
declare const BUILD: string;

/** What the panel sends. */
type Message = { type: "ready" } | { type: "resize"; height: number } | { type: "check"; text: string; role?: Role; installation?: string; template?: boolean; build?: string } | { type: "apply" };
type Mark = Pick<Library, "release" | "settings" | "project" | "version">;
function markOf({ release, settings, project, version }: Library): Mark {
  return project ? { release, settings, project, version } : { release, settings, version };
}

/** Where the file keeps what it has now: the release and the setting of the last run. */
const MARK = "stylos";
const WIDTH = 400;

const send = (type: "file" | "progress" | "plan" | "done" | "error", message: object) => figma.ui.postMessage({ type, ...message });

const reasonOf = (error: unknown) => (error instanceof Error ? error.message : String(error));

function readMark(): Mark | null {
  try {
    return JSON.parse(figma.root.getPluginData(MARK));
  } catch {
    return null;
  }
}

/** Tells the panel how far the work is, and waits for one frame, or Figma does not draw it. */
function progress(doing: string): Step {
  let last = 0;
  return async ({ name, done, of }) => {
    if (Date.now() - last < 100 && done < of) return;
    last = Date.now();
    send("progress", { doing, name, done, of });
    await new Promise<void>((resolve) => { setTimeout(resolve, 16); });
  };
}

const newer = (one: string, other: string) => {
  const than = other.split(".").map(Number);
  const [difference = 0] = one.split(".").map((part, i) => Number(part) - (than[i] ?? 0)).filter(Boolean);
  return difference > 0;
};

function readLibrary(text: string): Library {
  let library: Library | null;
  try {
    library = JSON.parse(text);
  } catch {
    throw new Error("This file is not JSON. Choose the file figma-library.json.");
  }
  if (library?.format !== "stylos-figma-library") throw new Error("This is not a library of Stylos. Choose the file figma-library.json.");
  if (library.version !== 2) throw new Error("Unsupported Figma library format. Rebuild the library or update the plugin.");
  const project = library.project;
  if (project !== undefined && (!project || typeof project.projectId !== "string" || !project.projectId.trim() ||
    !Number.isSafeInteger(project.revision) || project.revision < 1 || typeof project.build !== "string" ||
    !/^[0-9a-f]{64}$/.test(project.build))) throw new Error("Invalid project revision.");
  const current = readMark()?.project;
  if (current && current.projectId !== project?.projectId) {
    throw new Error(`This file belongs to project ${current.projectId}. Choose a revision of that project.`);
  }
  if (newer(library.release, RELEASE)) {
    throw new Error(`This library is from Stylos ${library.release} and the plugin is from ${RELEASE}. Update the plugin first.`);
  }
  if (!library.settings?.tones) throw new Error("This library has an earlier form. Make figma-library.json again and choose the new one.");
  return library;
}

/** What the file has and what it gets, for the panel. */
function planOf(library: Library, { made, changes, same, unknown, linked, retained }: Outcome) {
  const inVariables = (what: string) => Object.keys(library.collections).some((name) => what.startsWith(`${name}:`));
  const mark = readMark();
  const next = markOf(library);
  return {
    now: mark,
    next,
    // The file also has to learn of a choice that changes nothing in it, such as a density that the product gave up.
    due: linked.length + made.length + changes.length > 0 || Boolean((mark || library.project) && JSON.stringify(mark) !== JSON.stringify(next)),
    // Somebody else made these things, by hand or in another way.
    foreign: !mark && same + changes.length > 0,
    groups: [
      { name: "Link existing objects to Stylos", lines: linked },
      { name: "New", lines: made },
      { name: "Variables and shadows that change", lines: changes.filter((what) => inVariables(what) || what.startsWith("shadow ")) },
      { name: "Components that change", lines: changes.filter((what) => !inVariables(what) && !what.startsWith("shadow ")) },
      { name: "Not in this revision, kept for existing users", lines: retained, stays: true },
      { name: "Not managed by Stylos, stays as it is", lines: unknown.filter(name => !retained.includes(name)), stays: true },
    ].filter(({ lines }) => lines.length),
  };
}

let pending: { library: Library; setup?: Installation; mark: string; binding: string } | undefined;

async function check(message: Extract<Message, { type: "check" }>) {
  pending = undefined;
  const library = readLibrary(message.text);
  const mark = figma.root.getPluginData(MARK);
  const current = bindingOf(figma);
  const binding = JSON.stringify(current);
  const { role, installation, template } = message;
  if (!role && (current || template)) throw new Error("Use Studio Connect in this file.");
  if (role && (library.release !== RELEASE || (template ? library.project || message.build !== BUILD :
      !current || library.project?.build !== BUILD))) throw new Error("Incompatible template or Studio build.");
  const setup = role ? await prepareInstallation(figma, library, role, installation) : undefined;
  const input = setup ? sections(library, setup) : library;
  const report = await applyLibrary(figma, input, {
    adopt: readMark()?.version !== 2, ...setup?.options, write: false, step: progress("Comparing"),
  });
  const plan = planOf(input, report);
  if (setup && !current) plan.due = true;
  if (setup && !plan.due && setup.options.capture) await recordInstallation(figma, library, setup);
  pending = plan.due ? { library, setup, mark, binding } : undefined;
  send("plan", { ...plan, role });
}

async function apply() {
  if (!pending) throw new Error("Choose a library first.");
  const { library, setup, mark, binding } = pending;
  if (figma.root.getPluginData(MARK) !== mark || JSON.stringify(bindingOf(figma)) !== binding) {
    throw new Error("The applied revision has changed. Compare the library again.");
  }
  const fresh = setup && await prepareInstallation(figma, library, setup.role, setup.installation);
  const input = fresh ? sections(library, fresh) : library;
  const { release, settings } = library;
  const version = `Before Stylos ${release}, ${settings.anchor} px, ${settings.tones.primary}`;
  try {
    await figma.saveVersionHistoryAsync(version, "Saved by the Stylos plugin before it changed the library.");
  } catch (error) {
    throw new Error(`Figma could not save a version of the file, so nothing was changed. ${reasonOf(error)}`);
  }
  // One step back in Figma then undoes the whole run.
  figma.commitUndo();
  try {
    const verification = { ...fresh?.options, copy: false, write: false, adopt: false };
    const previous = fresh?.options.remote && !fresh.options.copy && await applyLibrary(figma, input, verification);
    const unchanged = previous && !previous.made.length && !previous.linked.length && !previous.changes.length;
    if (!unchanged) {
      await applyLibrary(figma, input, { adopt: readMark()?.version !== 2, ...fresh?.options, step: progress("Drawing") });
    }
    const remaining = unchanged ? previous : await applyLibrary(figma, input, verification);
    if (remaining.linked.length || remaining.changes.length || remaining.made.length) throw new Error("Verification found unapplied changes.");
    if (fresh) await recordInstallation(figma, library, fresh);
    figma.root.setPluginData(MARK, JSON.stringify(markOf(library)));
    try {
      if (figma.pluginId) figma.root.setRelaunchData({ update: "Update the Stylos library" });
    } catch {
      // Without the button in the properties panel the plugin still opens from the menu.
    }
    send("done", { version, now: readMark() });
  } catch (error) {
    throw new Error(`The library is drawn only in part. Apply it again to finish, or go back to “${version}” in the version history. ${reasonOf(error)}`);
  } finally {
    figma.commitUndo();
  }
}

let busy = false;
/** One long piece of work at a time: a look and a run never meet. */
async function alone(work: () => Promise<void>) {
  if (busy) return;
  busy = true;
  try {
    await work();
  } catch (error) {
    send("error", { text: reasonOf(error) });
  } finally {
    busy = false;
  }
}

figma.showUI(__html__, { width: WIDTH, height: 240, themeColors: true });
figma.ui.onmessage = async (message: Message) => {
  if (message.type === "ready") await alone(async () => {
    const current = bindingOf(figma);
    const copy = current && !current.project && current.file !== await fileIdentity(figma, current.role);
    const connected = current && (current.project || copy);
    const choices: { id: string; name: string; template: boolean }[] = [];
    if (figma.clientStorage && current?.role !== "Foundations") {
      for (const [id, catalog] of Object.entries(await catalogs(figma))) {
        choices.push({ id, name: catalog.name, template: catalog.publication.startsWith("template ") });
      }
    }
    send("file", { now: readMark(), release: RELEASE, ...(figma.clientStorage ? {
      role: connected ? current?.role : undefined, installation: current?.project ? current.installation : undefined,
      choices, build: BUILD,
    } : {}) });
  });
  if (message.type === "resize") figma.ui.resize(WIDTH, Math.max(200, Math.min(640, Math.round(message.height))));
  if (message.type === "check") await alone(() => check(message));
  if (message.type === "apply") await alone(apply);
};
