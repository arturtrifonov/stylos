// Shared by the plugin tests and the connected Studio check.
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
  function source() {
    const api = fakeFigma();
    api.root.children[0].name = "Overview";
    api.root.name = "Stylos";
    return open(api);
  }

  // Model Duplicate in place. Local references follow new asset IDs, while
  // private plugin data still contains the original IDs until installation.
  async function duplicate(api, prefix) {
    const assets = [...await api.variables.getLocalVariablesAsync(),
      ...await api.variables.getLocalVariableCollectionsAsync(), ...await api.getLocalEffectStylesAsync()];
    const remap = object => {
      if (!object || typeof object !== "object") return;
      if (object.type === "VARIABLE_ALIAS") object.id = prefix + object.id;
      else for (const value of Object.values(object)) remap(value);
    };
    for (const asset of assets) {
      asset.key = asset.id = prefix + asset.id;
      if (asset.variableCollectionId) asset.variableCollectionId = prefix + asset.variableCollectionId;
      remap(asset.valuesByMode);
      remap(asset.effects);
    }
    function visit(node) {
      if (node.type === "COMPONENT_SET") node.publishedKey = prefix + node.id;
      if (node.effectStyleId) node.effectStyleId = prefix + node.effectStyleId;
      remap(node.boundVariables);
      remap(node.fills);
      remap(node.strokes);
      node.explicitVariableModes = Object.fromEntries(Object.entries(node.explicitVariableModes)
        .map(([id, mode]) => [prefix + id, mode]));
      for (const child of node.children) visit(child);
    }
    for (const page of api.root.children) visit(page);
  }
  return { open, source, duplicate };
}
