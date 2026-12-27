// Compile the Input rules once per look. Only the small state/validation table
// crosses the release boundary. Size, content and switches stay independent.
import { MADE_AS, colorAt, valuesOf } from "./look.mjs";

export const inputParts = {
  arrow: "editable", clear: "clearable", value: "filled", placeholder: "empty", validation: "validated",
};

export function inputContract(entry) {
  const { look } = entry;
  const { places, states } = MADE_AS[look.made_as];
  const editable = states.filter(state => state !== "disabled" && state !== "read only");
  const validations = valuesOf(entry, "validation");
  const messages = ["error", "warning"];
  const onlyIn = {
    editable: { state: editable },
    clearable: { state: editable, "is filled": ["true"] },
    validated: { validation: validations.filter(value => look.marks[value]) },
    filled: { "is filled": ["true"] },
    empty: { "is filled": ["false"] },
  };
  const rows = {};
  for (const state of states) {
    const open = editable.includes(state);
    for (const validation of open ? validations : ["off"]) {
      const colors = Object.fromEntries(places.map(place => [place, colorAt(look, place, { state, validation })]));
      rows[`${state}/${validation}`] = {
        state, validation, colors,
        label: { state: state === "disabled" ? "disabled" : "default", validation: messages.includes(validation) ? validation : "off" },
        sign: look.marks[validation] ?? null,
        shadow: state === "focus" ? "focus/base" : open && look.colors.layer ? `elevation/${look.colors.layer}` : null,
      };
    }
  }
  return { rows, onlyIn, borderWidth: "border/width/normal" };
}
