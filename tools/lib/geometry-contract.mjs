// The installed generator ships the compiled rules instead of opening the registry.
import { FOCUS } from "./look.mjs";
import { loadRegistry } from "./registry.mjs";
import { geometryDefinition, loadDensity, readBase } from "./version.mjs";

export function loadGeometry(root, collections) {
  const { system } = loadDensity(root, loadRegistry(root));
  return geometryDefinition(readBase(collections), system);
}

// Generated families supply the normal step. Select shares Input sizes but has
// its own choice of shape. Legacy components keep their existing CSS steps.
export function loadCorners({ components }) {
  const step = key => components[key].radius.slice("radius/".length);
  return {
    Button: { binding: "button", step: step("button"), optional: true,
      focus: { side: "outside", border: FOCUS.offset } },
    "Button Icon": { binding: "button icon", step: "medium", optional: true },
    "Input Text": { binding: "input", step: step("input"), optional: true },
    Select: { binding: "select", step: step("input"), optional: true },
    Tag: { binding: "tag", step: "small", optional: true },
    Dropdown: { binding: "dropdown", step: step("dropdown") },
    "Dropdown Item Default": { binding: "dropdown item", step: step("dropdown item"),
      focus: { side: "inside", border: FOCUS.width } },
    "Button Inner": { binding: "button inner", step: "round" },
    Badge: { binding: "badge", step: "round" },
  };
}
