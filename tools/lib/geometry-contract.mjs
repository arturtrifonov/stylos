// The installed generator ships the compiled rules instead of opening the registry.
import { familyContract } from "./family-contract.mjs";
import { FOCUS } from "./look.mjs";
import { loadRegistry } from "./registry.mjs";
import { geometryDefinition, loadDensity, readBase } from "./version.mjs";

export function loadComponentContracts(root, collections) {
  const entries = loadRegistry(root);
  const { system } = loadDensity(root, entries);
  const geometry = geometryDefinition(readBase(collections), system);
  const corners = loadCorners(geometry);
  return { geometry, families: familyContract(entries, corners), corners };
}

// Generated families supply the normal step. Separate binding names keep
// existing Figma references intact even when the choice is shared.
function loadCorners({ components }) {
  const step = key => components[key].radius.slice("radius/".length);
  const action = { step: step("button"), focus: { side: "outside", border: FOCUS.offset } };
  return {
    Button: { binding: "button", ...action },
    "Button Icon": { binding: "button icon", ...action },
    "Input Text": { binding: "input", step: step("input") },
    Select: { binding: "select", step: step("input") },
    "Input Search": { binding: "input search", step: step("input") },
    "Text Area": { binding: "text area", step: step("input") },
    "Tag Interactive": { binding: "tag interactive", step: "small" },
    Tag: { binding: "tag", step: "small" },
    Dropdown: { binding: "dropdown", step: step("dropdown") },
    "Dropdown Item Default": { binding: "dropdown item", step: step("dropdown item"),
      focus: { side: "inside", border: FOCUS.width } },
    "Button Inner": { binding: "button inner", step: "round" },
    Badge: { binding: "badge", step: "round" },
  };
}
