// Shared by the plugin tests and the connected Studio check. Publication copies
// variable values so editing Foundations cannot implicitly update Components.
import { fakeFigma } from "./stand-in.mjs";

export function pluginFiles(code, ui) {
  const run = new Function("figma", "__html__", code);

  /** The built plugin, opened in a stand-in file. `ask` sends what the panel sends, and gives the answer. */
  function open(figma = fakeFigma()) {
    const answers = [];
    figma.ui = { postMessage: (message) => answers.push(message), resize() {} };
    figma.showUI = (html) => { figma.shown = html; };
    run(figma, ui);
    return {
      figma,
      async ask(type, message) {
        answers.length = 0;
        await figma.ui.onmessage({ type, ...message });
        return answers.filter((answer) => answer.type !== "progress").pop();
      },
      check(library) { return this.ask("check", { text: JSON.stringify(library) }); },
    };
  }
  const local = new Map(), published = new Map();
  const clientStorage = {
    async getAsync(key) { return structuredClone(local.get(key)); },
    async setAsync(key, value) { local.set(key, structuredClone(value)); },
  };
  function source(role) {
    const api = fakeFigma();
    api.clientStorage = clientStorage;
    api.root.children[0].name = "Overview";
    api.root.name = role;
    api.variables.importVariableByKeyAsync = api.importStyleByKeyAsync = async key => published.get(key);
    api.variables.getVariableCollectionByIdAsync = async id => published.get(id);
    return open(api);
  }
  async function publish(api) {
    for (const asset of [...await api.variables.getLocalVariablesAsync(), ...await api.variables.getLocalVariableCollectionsAsync(),
      ...await api.getLocalEffectStylesAsync()]) {
      published.set(asset.key, { ...asset, remote: true, valuesByMode: structuredClone(asset.valuesByMode) });
    }
  }
  async function duplicate(foundations, prefix) {
    for (const asset of [...await foundations.variables.getLocalVariablesAsync(),
      ...await foundations.variables.getLocalVariableCollectionsAsync(), ...await foundations.getLocalEffectStylesAsync()]) {
      asset.key = asset.id = prefix + asset.id;
      if (asset.variableCollectionId) asset.variableCollectionId = prefix + asset.variableCollectionId;
    }
  }
  return { open, source, publish, duplicate, local, published };
}
