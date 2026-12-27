import { MADE_AS } from "./look.mjs";

// IDs survive a display rename. The old registry's absent family denotes a singleton.
export function familyContract(entries, corners) {
  const policies = {
    Button: { step: corners.Button.step, round: "object", shadow: true, states: MADE_AS.button.states },
    Input: { step: corners["Input Text"].step, round: "object", states: MADE_AS["text field"].states },
    Tag: { step: corners.Tag.step, round: "pill" },
  };
  const result = {};
  for (const { id, name, family, api, look } of entries) {
    const key = family ?? id;
    const { members } = result[key] ??= { ...policies[key], members: {} };
    if (Object.hasOwn(members, id)) throw new Error(`Duplicate member ${id}.`);
    members[id] = { name };
    if (!["Button", "Button Icon", "Input Text", "Select"].includes(id)) continue;
    const parts = id === "Button Icon" ? ["icon"] : [...look.parts];
    const when = key === "Input" ? {
      arrow: "editable", clear: "clearable", value: "filled", placeholder: "empty", validation: "validated",
    } : { focus: "focused" };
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
