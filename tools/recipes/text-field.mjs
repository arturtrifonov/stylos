// How the system makes a box in which a person types one line. What a certain field looks
// like is in the `look` of its contract, and what it shares with a box that opens a list is
// in field.mjs.

import { camelName, pascalName, typeName } from "../build-ui-types.mjs";
import { slugPath } from "../lib/registry.mjs";
import { fieldCss, fieldProps, fieldScript, fieldSets, labelMarkup, readField } from "./field.mjs";
import { classOf, header } from "./shared.mjs";

const read = (entry) => readField(entry, { own: ["type"] });

function css(entry) {
  const parts = read(entry);
  const icon = `.${classOf(entry)}-icon`;
  return fieldCss(entry, parts, {
    control: "input",
    shut: "[readonly]",
    lines: { start: ["display: block"], end: ["text-overflow: ellipsis"] },
    inside({ rule, use, input }) {
      rule(`${input}::placeholder`, [`color: ${use("placeholder color")}`, "opacity: 1"]);
      rule(`${input}:focus`, ["text-overflow: clip"]);
    },
    last: parts.trailing && icon,
    ending({ rule, use }) {
      rule(icon, [`--stylos-icon-footprint: ${use("icon")}`, "position: relative", "flex: none", `width: ${use("icon place")}`, `height: ${use("icon")}`]);
      rule(`${icon} > *`, ["position: absolute", "top: 0", "inset-inline-start: 0", `width: ${use("icon")}`, `height: ${use("icon")}`]);
    },
  });
}

function svelte(entry) {
  const { look } = entry;
  const parts = read(entry);
  const { leading, trailing, suffix, after, shownBy } = parts;
  const className = classOf(entry);
  const [slug, Label] = [slugPath(entry.id), pascalName(look.label)];
  const [lead, trail, words] = [leading, trailing, suffix].map((name) => name && camelName(name));
  const [showsLead, showsTrail, showsWords] = [leading, trailing, suffix].map((name) => name && camelName(shownBy(name)));
  const when = { leading: lead && `${showsLead} && ${lead}`, suffix: words && showsWords, validation: "mark", trailing: trail && `${showsTrail} && ${trail}` };
  const measured = [lead && `${showsLead} && !!${lead}`, showsWords, "!!mark", trail && `${showsTrail} && !!${trail}`].filter(Boolean);
  const kindOf = (name) => (name === "validation" ? name : name === suffix ? "suffix" : "trailing");
  const written = {
    suffix: `<span class="${className}-suffix" id={suffixId}>{${words}}</span>`,
    validation: `<span class="${className}-validation" aria-hidden="true"><Icon name={mark} /></span>`,
    trailing: `<span class="${className}-icon" data-position="trailing" aria-hidden="true">{@render ${trail}()}</span>`,
  };
  const group = after.map(kindOf).map((kind) => (kind === "trailing" ? `(${when[kind]})` : when[kind])).join(" || ");
  const list = (items) => items.filter(Boolean).join("\n");
  return `<!-- ${header(entry)} -->
<script lang="ts">
  import { untrack } from "svelte";
  import type { HTMLInputAttributes } from "svelte/elements";
  import "./${slug}.css";
  import ${Label} from "../${slugPath(look.label)}/${Label}.svelte";
  import Icon from "../icon/Icon.svelte";
  import type { ${typeName(entry.id)} } from "./props.ts";
  import { inputTextBehavior, observeFieldsets } from "../../behaviors/input-text.ts";

  let {
${fieldProps(entry)}
  }: ${typeName(entry.id)} = $props();

  const instanceId = $props.id();
  const initialValue = untrack(() => value);
  const controlId = $derived(id ?? \`${slug}-\${instanceId}\`);
${fieldScript(entry, parts)}

  // The measuring starts when a part at the side appears, and a plain field needs none.
  const measure = (parts: boolean[]) => (parts.some(Boolean)
    ? (field: HTMLElement) => inputTextBehavior(field).destroy
    : undefined);
</script>

<div
  class="${className}"
  data-type={type}
  data-size={size}
  {@attach (field) => observeFieldsets(field, (next) => { fieldsetDisabled = next; })}
  data-state={fieldState}
  data-validation={outcome}
  data-is-filled={value !== ""}
  data-has-placeholder={hasPlaceholder}
>
${labelMarkup(entry)}
  <div class="${className}-field" data-surface-layer="${look.colors.layer}" data-surface-attachment="in-layout"
    {@attach measure([${measured.join(", ")}])}>
    <input
      {type}
      id={controlId}
      {name} {form}
      autocomplete={autocomplete as HTMLInputAttributes["autocomplete"]}
      bind:value
      defaultValue={initialValue}
      placeholder={hasPlaceholder ? placeholderText : undefined}
      disabled={interactionState === "disabled"}
      readonly={interactionState === "read only"}
      required={isRequired}
      aria-label={hasLabel ? undefined : accessibleName}
      aria-labelledby={hasLabel ? labelTextId : labelIds}
      aria-describedby={describedBy}
      aria-invalid={outcome === "error" ? "true" : undefined}
      {oninput} {onchange}
    />
${list([
    leading && `    {#if ${when.leading}}<span class="${className}-leading" data-position="leading" aria-hidden="true">{@render ${lead}()}</span>{/if}`,
    `    {#if ${group}}`,
    `      <span class="${className}-trailing">${after.map(kindOf).map((kind) => `{#if ${when[kind]}}${written[kind]}{/if}`).join("")}</span>`,
    "    {/if}",
  ])}
  </div>
</div>
`;
}

const sets = (entry, tools) => fieldSets(entry, read(entry), tools, { value: { name: "value", text: "Input text" } });

export const textField = { css, svelte, sets };
