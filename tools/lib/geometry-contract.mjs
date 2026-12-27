// The installed generator ships this JSON instead of opening the registry.
import { loadRegistry } from "./registry.mjs";
import { geometryDefinition, loadDensity, readBase } from "./version.mjs";

export function loadGeometry(root, collections) {
  const { system } = loadDensity(root, loadRegistry(root));
  return geometryDefinition(readBase(collections), system);
}
