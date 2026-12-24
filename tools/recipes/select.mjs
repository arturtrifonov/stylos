// How the system makes a box that shows the chosen option and opens a list with the others.
// What a certain one looks like is in the `look` of its contract, and what it shares with a
// box in which a person types is in field.mjs.

import { camelName, pascalName, typeName } from "../build-ui-types.mjs";
import { slugPath } from "../lib/registry.mjs";
import { OPEN, fieldCss, fieldProps, fieldScript, fieldSets, labelMarkup, readField } from "./field.mjs";
import { classOf, header } from "./shared.mjs";

/** The parts after the text that no property names: what empties the field, and the arrow of the list. */
const ADDED = ["clear", "arrow"];
const read = (entry) => readField(entry, {
  own: ["input text", "has clear button", "clear accessible name", "max height", "options slot"], added: ADDED,
});

function css(entry) {
  const parts = read(entry);
  const className = classOf(entry);
  const clear = `stylos-${slugPath(entry.look.clear)}`;
  const value = `.${className}-value`;
  return fieldCss(entry, parts, {
    control: `.${className}-trigger`,
    shut: '[aria-readonly="true"]',
    // The list takes the focus when it opens, and the field still shows that a person is in it.
    focus: ':is(:focus, [aria-expanded="true"])',
    lines: { start: ["display: flex", "align-items: center"], end: ["text-align: start", "cursor: pointer"] },
    inside({ rule, note, use, input }) {
      note("The text is cut at the end. The space above and below it is for the letters that are higher\n * or lower than their line.");
      rule(value, ["display: block", "min-width: 0", `padding-block: ${use("gap")}`, "overflow: hidden", "text-overflow: ellipsis", "white-space: nowrap"]);
      rule(`.${className}[data-is-filled="false"] ${value}`, [`color: ${use("placeholder color")}`]);
      rule(`${input}[aria-readonly="true"]`, ["cursor: default"]);
      note("The browser's own control takes part in forms. Nobody sees it, and Tab passes it by.");
      rule(`.${className}-field > select`, [
        "position: absolute", "width: var(--stylos-border-width-normal)", "height: var(--stylos-border-width-normal)", "padding: 0", "border: 0",
        "clip-path: inset(50%)", "overflow: hidden", "white-space: nowrap",
      ]);
    },
    last: `.${className}-trailing > .stylos-icon`,
    ending({ rule, use, trail }) {
      rule(`${trail} > .stylos-icon`, [`--stylos-icon-footprint: ${use("icon")}`, "flex: none", `margin-inline-end: calc(-1 * ${use("overhang")})`]);
      rule(`${trail} > .${clear}`, [`--${clear}-footprint: ${use("icon_secondary")}`, `margin-inline-end: calc(-1 * ${use("overhang secondary")})`, "pointer-events: auto"]);
    },
  });
}

function svelte(entry) {
  const { look } = entry;
  const parts = read(entry);
  const { leading, suffix, after, shownBy } = parts;
  const className = classOf(entry);
  const slug = slugPath(entry.id);
  const [Label, Clear, List] = [look.label, look.clear, look.list].map(pascalName);
  const from = (id) => `import ${pascalName(id)} from "../${slugPath(id)}/${pascalName(id)}.svelte";`;
  const [lead, words] = [leading, suffix].map((name) => name && camelName(name));
  const [showsLead, showsWords] = [leading, suffix].map((name) => name && camelName(shownBy(name)));
  const kindOf = (name) => (name === suffix ? "suffix" : name);
  const when = { suffix: showsWords, clear: "showsClear", validation: "mark", arrow: 'fieldState === "default"' };
  const written = {
    suffix: `<span class="${className}-suffix" id={suffixId}>{${words}}</span>`,
    clear: `<${Clear}
        accessibleName={clearAccessibleName || \`Clear \${fieldName}\`}
        onclick={() => { value = ""; trigger.focus({ preventScroll: true }); }}>{#snippet icon()}<Icon name="${look.marks.clear}" />{/snippet}</${Clear}>`,
    validation: `<span class="${className}-validation" aria-hidden="true"><Icon name={mark} /></span>`,
    arrow: `<Icon name="${look.marks.arrow}" />`,
  };
  const kinds = after.map(kindOf);
  const measured = [lead && `${showsLead} && !!${lead}`, ...kinds.map((kind) => (kind === "validation" ? "!!mark" : when[kind]))].filter(Boolean);
  return `<!-- ${header(entry)} -->
<script lang="ts">
  import { untrack } from "svelte";
  import "./${slug}.css";
  ${from(look.label)}
  import Icon from "../icon/Icon.svelte";
  ${from(look.clear)}
  ${from(look.list)}
  import type { ${typeName(entry.id)} } from "./props.ts";
  import { inputTextBehavior } from "../../behaviors/input-text.ts";
  import { singleSelectBehavior } from "../../behaviors/single-select.ts";

  let {
${fieldProps(entry, { state: `state: interactionState = ${JSON.stringify(entry.api.find(({ name }) => name === "state").default)}`, "options slot": "children" })}
  }: ${typeName(entry.id)} = $props();

  const instanceId = $props.id();
  const initialValue = untrack(() => value);
  const initialLabel = untrack(() => inputText || value);
  const controlId = $derived(id ?? \`${slug}-\${instanceId}\`);
  // A form may disable a whole group of fields, and only the browser knows that.
  let fieldsetDisabled = $state(false);
  const fieldState = $derived(fieldsetDisabled ? "disabled" : interactionState);
${fieldScript(entry, parts, "fieldState")}
  const fieldName = $derived(hasLabel ? labelText : accessibleName ?? "");
  const showsClear = $derived(hasClearButton && !!value && fieldState === "default");
  // The behaviour finds the words of the chosen value in the list. Until then they come from outside.
  let resolvedLabel = $state("");
  const displayText = $derived(value ? resolvedLabel || inputText || value : hasPlaceholder ? placeholderText : "");
  let trigger: HTMLButtonElement;

  // The measuring starts when a part at the side appears, and a plain field needs none.
  const measure = (parts: boolean[]) => (parts.some(Boolean)
    ? (field: HTMLElement) => inputTextBehavior(field).destroy
    : undefined);
</script>

<div
  class="${className}"
  data-size={size}
  data-state={fieldState}
  data-validation={outcome}
  data-is-filled={value !== ""}
  use:singleSelectBehavior={{
    id: controlId, value, accessibleName: hasLabel ? "" : fieldName,
    disabled: interactionState === "disabled", readOnly: fieldState === "read only", invalid: outcome === "error", required: isRequired,
    name, form, autocomplete, labelIds: hasLabel ? labelTextId : labelIds, descriptionIds: describedBy,
    onValueChange: (next) => { value = next; }, onLabelChange: (next) => { resolvedLabel = next; },
    onDisabledChange: (next) => { fieldsetDisabled = next; }, oninput, onchange,
  }}
>
${labelMarkup(entry, "fieldState")}
  <div class="${className}-field" data-surface-layer="${look.colors.layer}" data-surface-attachment="in-layout"
    {@attach measure([${measured.join(", ")}])}>
    <button class="${className}-trigger" type="button" id={controlId} bind:this={trigger} data-dropdown-trigger
      role="combobox" aria-haspopup="listbox" aria-expanded="false" aria-controls={\`\${controlId}-options\`}
      aria-label={hasLabel ? undefined : fieldName || undefined}
      aria-labelledby={hasLabel ? labelTextId : labelIds}
      aria-describedby={describedBy}
      aria-readonly={fieldState === "read only" || undefined}
      aria-invalid={outcome === "error" || undefined}
      aria-required={isRequired || undefined}
      disabled={fieldState === "disabled"}><span class="${className}-value">{displayText}</span></button>
    <!-- The behaviour keeps the options of this control, so only the first one is written here. -->
    <select data-select-native id={\`\${controlId}-native\`} {name} {form} tabindex="-1" aria-hidden="true"
      disabled={fieldState === "disabled"} required={isRequired && fieldState === "default"}>
      <option value={initialValue}>{initialLabel}</option>
    </select>
${[
    leading && `    {#if ${showsLead} && ${lead}}<span class="${className}-leading" data-position="leading" aria-hidden="true">{@render ${lead}()}</span>{/if}`,
    `    {#if ${kinds.map((kind) => when[kind]).join(" || ")}}`,
    `      <span class="${className}-trailing">${kinds.map((kind) => `{#if ${when[kind]}}${written[kind]}{/if}`).join("")}</span>`,
    "    {/if}",
  ].filter(Boolean).join("\n")}
  </div>
  <div data-dropdown-positioner hidden>
    <${List} {size} accessibleName={fieldName} {maxHeight} id={\`\${controlId}-options\`}>
      {#snippet contentSlot()}{@render children?.()}{/snippet}
    </${List}>
  </div>
</div>
`;
}

/** The list is a component of its own, so the drawing has only the field. */
function sets(entry, tools) {
  const { look } = entry;
  const { own } = tools;
  const parts = read(entry);
  const has = entry.api.find(({ name }) => name === "has clear button");
  return fieldSets(entry, parts, tools, {
    value: { name: "input text", text: "Selected option" },
    added: {
      // The button is as large as the mark, and its icon hangs out of its place as the arrow does.
      clear: { type: "row", name: "clear", width: own("icon secondary place"), shownBy: has.name, onlyIn: { state: OPEN, "is filled": ["true"] }, parts: [
        { type: "component", name: look.clear, page: look.clear, set: look.clear, variant: "clear", axes: [], width: own("icon secondary"), height: own("icon secondary"),
          icons: { icon: look.marks.clear }, closed: true },
      ] },
      arrow: { type: "icon", name: "arrow", icon: look.marks.arrow, size: own("icon"), width: own("icon place"), align: "start", color: "text", onlyIn: { state: OPEN } },
    },
    properties: [{ name: has.name, type: "BOOLEAN", value: has.default }],
    also: { clear: { state: "default" } },
  });
}

export const select = { css, svelte, sets };
