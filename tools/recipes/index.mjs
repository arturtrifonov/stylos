// What the system can make, by the name that a look gives in `made_as`. A recipe knows one
// kind of control and no certain component.

import { button } from "./button.mjs";
import { label } from "./label.mjs";
import { list } from "./list.mjs";
import { option } from "./option.mjs";
import { textField } from "./text-field.mjs";

export const RECIPES = { button, label, "text field": textField, option, list };
