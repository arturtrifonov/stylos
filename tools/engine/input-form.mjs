// Exercise the generated controls with native form ownership and the real list adapter.
import { mount } from "svelte";
import InputForm from "./InputForm.svelte";
import { compare } from "./scenarios.mjs";

const press = (node, key) => node.dispatchEvent(new KeyboardEvent("keydown", { key, bubbles: true, cancelable: true }));
const settle = () => new Promise(resolve => setTimeout(resolve, 100));

async function checkForm() {
  const app = mount(InputForm, { target: document.body });
  await settle();
  const form = document.querySelector("form");
  const group = form.querySelector("fieldset");
  const input = form.querySelector("input");
  const select = form.querySelector("[data-dropdown-trigger]");
  const data = () => Object.fromEntries(new FormData(form));
  const initial = { text: "hello", choice: "a" };
  const validations = () => [...form.querySelectorAll(".stylos-input-text, .stylos-select")].map(e => e.dataset.validation);
  compare(initial, data(), "initial form");
  compare(["error", "warning"], validations(), "initial validation");
  group.disabled = true;
  await settle();
  compare(["off", "off"], validations(), "disabled fieldset");
  compare({}, data(), "disabled submission");
  group.disabled = false;
  await settle();
  compare(["error", "warning"], validations(), "restored validation");
  app.change("read only");
  await settle();
  compare(true, input.readOnly, "read only input");
  compare(["off", "off"], validations(), "read only validation");
  compare(initial, data(), "read only submission");
  app.change("default");
  await settle();
  select.focus();
  await settle();
  press(select, "ArrowDown");
  await settle();
  compare("true", select.getAttribute("aria-expanded"), "open list");
  press(document.activeElement, "Escape");
  await settle();
  compare("false", select.getAttribute("aria-expanded"), "dismiss list");
  form.querySelector(".stylos-button-inner").click();
  await settle();
  compare(true, document.activeElement === select, "focus after clearing");
  compare({ text: "hello", choice: "" }, data(), "clear");
  input.value = "changed";
  input.dispatchEvent(new Event("input", { bubbles: true }));
  await settle();
  compare({ text: "changed", choice: "" }, data(), "edit");
  form.reset();
  await settle();
  compare(initial, data(), "form reset");
}

let failure;
window.addEventListener("error", event => { failure = event.message; });
window.addEventListener("unhandledrejection", event => { failure = String(event.reason); });
checkForm().catch(error => { failure = error.stack || String(error); }).finally(() => {
  const report = failure ? { error: failure } : { result: "passed" };
  document.body.textContent = "RESULT:" + encodeURIComponent(JSON.stringify(report));
});
