// The plugin that makes the Stylos library in a Figma file, and updates it there. This half
// runs in the sandbox of Figma and has its Plugin API; ui.html is the panel, and the two
// talk by messages. tools/build-figma-plugin.mjs makes one file of this one and of the code
// that draws, and puts the release in RELEASE.
//
// A person chooses a library, sees what would change, and only then applies it.

import { applyLibrary } from "../../tools/figma/apply.mjs";

/** Where the file keeps what it has now: the release and the setting of the last run. */
const MARK = "stylos";
const WIDTH = 400;

const send = (type, message) => figma.ui.postMessage({ type, ...message });

function readMark() {
  try {
    return JSON.parse(figma.root.getPluginData(MARK));
  } catch {
    return null;
  }
}

/** Tells the panel how far the work is, and lets Figma draw it. */
function progress(doing) {
  let last = 0;
  return async ({ name, done, of }) => {
    if (Date.now() - last < 100 && done < of) return;
    last = Date.now();
    send("progress", { doing, name, done, of });
    await new Promise((resolve) => { setTimeout(resolve, 0); });
  };
}

const newer = (one, other) => {
  const [a, b] = [one, other].map((release) => release.split(".").map(Number));
  const i = a.findIndex((part, at) => part !== b[at]);
  return i >= 0 && a[i] > b[i];
};

function readLibrary(text) {
  let library;
  try {
    library = JSON.parse(text);
  } catch {
    throw new Error("This file is not JSON. Choose the file figma-library.json.");
  }
  if (library?.format !== "stylos-figma-library") throw new Error("This is not a library of Stylos. Choose the file figma-library.json.");
  if (newer(library.release, RELEASE)) {
    throw new Error(`This library is from Stylos ${library.release} and the plugin is from ${RELEASE}. Update the plugin first.`);
  }
  return library;
}

/** What the file has and what it gets, for the panel. */
function planOf(library, { made, changes, same, unknown }) {
  const inVariables = (what) => Object.keys(library.collections).some((name) => what.startsWith(`${name}:`));
  const mark = readMark();
  return {
    now: mark,
    next: { release: library.release, settings: library.settings },
    // Somebody else made these things, by hand or in another way.
    foreign: !mark && same + changes.length > 0,
    groups: [
      { name: "New", lines: made },
      { name: "Variables and shadows that change", lines: changes.filter((what) => inVariables(what) || what.startsWith("shadow ")) },
      { name: "Components that change", lines: changes.filter((what) => !inVariables(what) && !what.startsWith("shadow ")) },
      { name: "Not in this library, stays as it is", lines: unknown, stays: true },
    ].filter(({ lines }) => lines.length),
  };
}

let library;

const ACTIONS = {
  async ready() {
    send("file", { now: readMark(), release: RELEASE });
  },
  async resize({ height }) {
    figma.ui.resize(WIDTH, Math.max(200, Math.min(640, Math.round(height))));
  },
  async check({ text }) {
    library = undefined;
    const chosen = readLibrary(text);
    const report = await applyLibrary(figma, chosen, { write: false, step: progress("Comparing") });
    library = chosen;
    send("plan", planOf(chosen, report));
  },
  async apply() {
    if (!library) throw new Error("Choose a library first.");
    const version = `Before Stylos ${library.release}, ${library.settings.anchor} px, ${library.settings.primary}`;
    try {
      await figma.saveVersionHistoryAsync(version, "Saved by the Stylos plugin before it changed the library.");
    } catch (error) {
      throw new Error(`Figma could not save a version of the file, so nothing was changed. ${error.message}`);
    }
    // One step back in Figma then undoes the whole run.
    figma.commitUndo();
    try {
      await applyLibrary(figma, library, { step: progress("Drawing") });
      const { release, settings } = library;
      figma.root.setPluginData(MARK, JSON.stringify({ release, settings }));
      try {
        figma.root.setRelaunchData({ [figma.pluginId]: "Update the Stylos library" });
      } catch {
        // Without the button in the properties panel the plugin still opens from the menu.
      }
      send("done", { version, now: readMark() });
    } catch (error) {
      throw new Error(`The library is drawn only in part. Apply it again to finish, or go back to “${version}” in the version history. ${error.message}`);
    } finally {
      figma.commitUndo();
    }
  },
};

let busy = false;
figma.ui.onmessage = async (message) => {
  const long = message.type === "check" || message.type === "apply";
  if (!ACTIONS[message.type] || (long && busy)) return;
  if (long) busy = true;
  try {
    await ACTIONS[message.type](message);
  } catch (error) {
    send("error", { text: error.message });
  } finally {
    if (long) busy = false;
  }
};
figma.showUI(__html__, { width: WIDTH, height: 240, themeColors: true });
