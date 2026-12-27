import { buttonContract } from "./button-contract.mjs";
import { inputContract, inputParts } from "./input-contract.mjs";
import { MADE_AS } from "./look.mjs";

// IDs survive a display rename. The old registry's absent family denotes a singleton.
export function familyContract(entries, corners) {
  const policies = {
    Button: { step: corners.Button.step, round: "object", shadow: true, states: MADE_AS.button.states },
    Input: { step: corners["Input Text"].step, round: "object", shadow: true, states: MADE_AS["text field"].states },
    Tag: { step: corners.Tag.step, round: "pill" },
  };
  const result = {};
  for (const entry of entries) {
    const { id, name, family, api, look } = entry;
    const key = family ?? id;
    const { members } = result[key] ??= { ...policies[key], members: {} };
    if (Object.hasOwn(members, id)) throw new Error(`Duplicate member ${id}.`);
    members[id] = { name };
    if (!["Button", "Button Icon", "Input Text", "Select"].includes(id)) continue;
    const parts = [...look.parts];
    const kind = key === "Input" ? "field" : "button";
    const contract = kind === "field" ? inputContract(entry) : buttonContract(entry);
    if (result[key][kind] && JSON.stringify(result[key][kind]) !== JSON.stringify(contract)) {
      throw new Error(`Diverging ${key} rules for ${id}.`);
    }
    result[key][kind] = contract;
    const when = key === "Input" ? inputParts : { focus: "focused" };
    if (key === "Button") parts.push("focus");
    if (key === "Input") parts.splice(parts.indexOf("value") + 1, 0, "placeholder");
    const axes = api.filter(p => ["size", "tone", "variant", "validation"].includes(p.name));
    members[id].model = {
      parts: parts.map(id => ({ id, when: when[id] ?? "always" })),
      properties: api.map(p => p.name),
      axes: Object.fromEntries(axes.map(p => [p.name, { initial: p.default, values: p.values.map(v => v.value) }])),
    };
  }
  return result;
}
