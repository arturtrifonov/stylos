// Use the packaged plugin in the Plugin API model. Native publication and
// accepting an update in another document still require the Figma check.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { pluginFiles } from "../../figma/plugin-files.mjs";
import { publishedLibrary } from "../../../apps/figma-plugin/connect.mjs";

const read = file => readFileSync(new URL("../../../build/figma-plugin/" + file, import.meta.url), "utf8");
const binding = plugin => JSON.parse(plugin.figma.root.getPluginData("stylosInstallation"));

export async function figmaPair(address, token) {
  const { source, duplicate, publish, published } = pluginFiles(read("code.js"), read("ui.html"));
  const foundations = source("Foundations"), components = source("Components");
  const { build, release } = await foundations.ask("ready");
  // Only substitute the transport destination. Keep the panel's URL checks,
  // authenticated HTTP requests, numbered download and integrity checks.
  const hosted = address.replace(/^http:\/\/127\.0\.0\.1:\d+/, "https://stylos.arturtrifonov.com/app");
  const download = (credential = token, expected = build) =>
    publishedLibrary(hosted, credential, "", expected, release, (url, options) => {
      assert.ok(url.startsWith(hosted));
      return fetch(address + url.slice(hosted.length), options);
    });

  async function apply(plugin, request, interrupt = false) {
    const plan = await plugin.ask("check", request);
    assert.equal(plan.type, "plan", plan.text);
    assert.equal(plan.due, true);
    if (interrupt) {
      // Interrupt an actual write, after two variables have already changed.
      const before = binding(plugin);
      const variables = await plugin.figma.variables.getLocalVariablesAsync();
      const setters = variables.map(variable => variable.setValueForMode);
      let writes = 0;
      variables.forEach((variable, i) => {
        variable.setValueForMode = (...args) => {
          if (++writes === 3) throw new Error("interrupted");
          setters[i].call(variable, ...args);
        };
      });
      const failure = await plugin.ask("apply");
      variables.forEach((variable, i) => { variable.setValueForMode = setters[i]; });
      assert.equal(failure.type, "error");
      assert.match(failure.text, /only in part.*interrupted/);
      assert.deepEqual(binding(plugin), before);
    }
    const result = await plugin.ask("apply");
    assert.equal(result.type, "done", result.text);
    const repeat = await plugin.ask("check", request);
    assert.equal(repeat.due, false, repeat.text);
  }
  for (const [role, plugin] of [["Foundations", foundations], ["Components", components]]) {
    const template = JSON.parse(read(role + ".template.json"));
    assert.equal(template.role, role);
    await apply(plugin, { role, template: true, text: JSON.stringify(template.library), build: template.build,
      installation: role === "Components" ? binding(foundations).installation : undefined });
    if (role === "Foundations") await publish(foundations.figma);
  }
  await duplicate(foundations.figma, "copy-");
  const sets = components.figma.root.children.flatMap(page => page.children).filter(node => node.type === "COMPONENT_SET");
  for (const set of sets) set.publishedKey = "copy-" + set.id;
  const variant = (name, state = "default") => sets.find(set => set.name === name).children.find(node => {
    const axes = node.variantProperties;
    return axes.size === "medium" && (!axes.tone || axes.tone === "primary") && (!axes.state || axes.state === state)
      && (!axes.validation || axes.validation === "off") && (!axes["is filled"] || axes["is filled"] === "false");
  });
  const button = variant("Button Base");
  const form = () => [variant("Button Base"), variant("Input Text"), variant("Select"), variant("Dropdown")];
  const controls = form();
  const instances = controls.map(node => node.createInstance());
  const properties = Object.keys(instances[0].componentProperties);
  const edits = { [properties.find(k => k.startsWith("label text#"))]: "Invite",
    [properties.find(k => k.startsWith("leading icon#"))]: "custom-mark" };
  instances[0].setProperties(edits);

  async function reject(plugin, request, reason) {
    const before = binding(plugin);
    const versions = plugin.figma.versions.length;
    const plan = await plugin.ask("check", request);
    assert.equal(plan.type, "error");
    assert.match(plan.text, reason);
    assert.deepEqual(binding(plugin), before);
    assert.equal(plugin.figma.versions.length, versions);
  }

  async function update(revision) {
    const text = await download();
    const library = JSON.parse(text);
    assert.equal(library.project.revision, revision);
    const first = { text, role: "Foundations" };
    const next = { text, role: "Components", installation: binding(foundations).installation };
    if (binding(components).project) {
      await reject(components, next, /publish it first/);
      const other = { ...library, project: { ...library.project, projectId: "another" } };
      await reject(foundations, { ...first, text: JSON.stringify(other) }, /belongs to project/);
    }
    await apply(foundations, first, revision === 2);
    next.installation = binding(foundations).installation;
    await reject(components, next, /Cannot verify published Foundations/);
    await publish(foundations.figma);
    await apply(components, next);
    for (const plugin of [foundations, components]) assert.deepEqual(binding(plugin).project, library.project);
    const size = [...published.values()].find(asset => asset.name === "size" && asset.id.startsWith("copy-") && asset.modes);
    const medium = size.modes.find(mode => mode.name === "medium").modeId;
    for (const [index, node] of form().entries()) {
      assert.equal(node, controls[index]);
      assert.equal(await instances[index].getMainComponentAsync(), node);
      assert.equal(node.explicitVariableModes[size.id], medium);
    }
    for (const [key, value] of Object.entries(edits)) assert.equal(instances[0].componentProperties[key].value, value);
  }

  // Resolve the actual remote variable on the drawn node, following aliases
  // through the selected size, density and theme, independently of CSS.
  function inspect(theme) {
    function resolve(alias, seen = new Set()) {
      const variable = published.get(alias.id);
      assert.ok(variable && !seen.has(alias.id), "missing or cyclic binding " + alias.id);
      seen.add(alias.id);
      const collection = published.get(variable.variableCollectionId);
      // New scale steps can be created after Duplicate. Their collection
      // still has to belong to the destination, even with a fresh variable ID.
      assert.ok(collection.id.startsWith("copy-"), "binding to template " + variable.name);
      const mode = { color: theme, density: "regular", size: "medium" }[collection.name] ?? "default";
      const { modeId } = collection.modes.find(item => item.name === mode);
      const value = variable.valuesByMode[modeId];
      return value.type === "VARIABLE_ALIAS" ? resolve(value, seen) : value;
    }
    const field = node => node.children.find(child => child.name === "field");
    const shape = node => [resolve(node.boundVariables.height), resolve(node.boundVariables.topLeftRadius)];
    const fill = node => {
      const { r, g, b, a } = resolve(node.fills[0].boundVariables.color);
      assert.equal(a ?? 1, 1);
      return "rgb(" + [r, g, b].map(channel => Math.round(channel * 255)).join(", ") + ")";
    };
    const square = button.children.find(node => node.name === "leading icon").children[0];
    const [mask, ink] = square.children;
    assert.equal(mask.children[0].type, "INSTANCE");
    assert.deepEqual([mask.type, mask.isMask, mask.maskType], ["FRAME", true, "ALPHA"]);
    assert.equal(fill(ink), fill(button.children.find(node => node.name === "label text")));
    return {
      button: shape(button), padding: resolve(button.boundVariables.paddingRight),
      // The slot accommodates optical overhang. Measure the icon square itself.
      icon: resolve(square.boundVariables.width),
      background: fill(button), hover: fill(variant("Button Base", "hover")),
      input: shape(field(controls[1])), select: shape(field(controls[2])),
      dropdown: resolve(controls[3].boundVariables.topLeftRadius),
    };
  }
  return { update, inspect, download, revision: () => binding(components).project.revision };
}
