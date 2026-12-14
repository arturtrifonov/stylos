import { singleSelectBehavior } from "./single-select.js";
// Select shares this adapter internally; Dropdown's external-trigger contract
// remains a plain single-choice panel without form participation.
export function dropdownBehavior(root, options) {
    return singleSelectBehavior(root, options);
}
