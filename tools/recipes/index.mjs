// What the system can make, by the name that a look gives in `made_as`. A recipe knows one
// kind of control and no certain component.

import { button } from "./button.mjs";
import { innerButton } from "./inner-button.mjs";
import { label } from "./label.mjs";
import { list } from "./list.mjs";
import { option } from "./option.mjs";
import { select } from "./select.mjs";
import { textField } from "./text-field.mjs";

export const RECIPES = { button, "icon button": button, "inner button": innerButton, label, "text field": textField, select, option, list };
