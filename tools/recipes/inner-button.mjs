// How the system makes a button that looks like an icon and takes no more place than one.
// It stands inside another component. What a certain one looks like is in the `look` of its
// contract.

import { camelName, typeName } from "../build-ui-types.mjs";
import { FOCUS, MADE_AS, colorAt } from "../lib/look.mjs";
import { slugPath } from "../lib/registry.mjs";
import { HALO } from "../lib/version.mjs";
import { checkProperties, classOf, colorRules, colorVar, header, ownNames, propOf, rowVar, sheet } from "./shared.mjs";

const { places, states } = MADE_AS["inner button"];
const KNOWN = ["icon", "state", "accessible name", "id", "description ids", "onclick"];
/** How far the halo and the ring of the focus stand out on each side, as a part of the size. */
const OUT = { halo: Number(((HALO - 1) / 2).toFixed(3)), ring: 0.05 };

function css(entry) {
  checkProperties(entry, KNOWN, KNOWN);
  const { look } = entry;
  const className = classOf(entry);
  const { own, use } = ownNames(className);
  const { rule, note, text } = sheet(entry, [], ["Icon"]);
  const button = `.${className}`;
  const quick = (what) => `transition: ${what} var(--stylos-motion-duration-micro) var(--stylos-motion-easing-linear)`;
  const pseudo = { hover: ":enabled:hover", active: ":enabled:active", disabled: ":disabled" };
  const { start, rules } = colorRules(entry, { places, states, select: (state) => `${button}${pseudo[state]}` });
  const around = (share) => ['content: ""', 'content: "" / ""', "position: absolute", `inset: ${-100 * share}%`, "border-radius: var(--stylos-radius-round)"];

  note(`Whoever holds the button may give it another size with --${className}-footprint, and another\n * colour with --${className}-color.`);
  rule(button, [
    `${own("height")}: var(--${className}-footprint, ${rowVar(look.height)})`,
    `--stylos-icon-footprint: ${use("height")}`,
    ...start,
    "position: relative", "z-index: 0", "display: inline-flex", "align-items: center", "justify-content: center", "flex: none",
    "vertical-align: middle", "box-sizing: border-box", `width: ${use("height")}`, `height: ${use("height")}`, "padding: 0", "border: 0",
    "border-radius: var(--stylos-radius-round)", "background-color: transparent", `color: var(--${className}-color, ${use("text color")})`,
    "cursor: pointer", "appearance: none", quick("color"),
  ]);
  for (const [selector, lines] of rules) rule(selector, lines);
  rule(`${button}:disabled`, [`color: ${use("text color")}`, "cursor: default"]);

  note("The halo takes no place, and a click on it counts. The empty alternative text keeps this box out\n" +
    " * of the accessibility tree, and an older browser takes the plain line before it.");
  rule(`${button}::before`, [...around(OUT.halo), "z-index: -1", `background-color: ${use("fill color")}`, quick("background-color")]);
  rule(`${button}:focus-visible`, ["outline: none"]);
  rule(`${button}:focus-visible::after`, [
    ...around(OUT.ring), `outline: ${rowVar(`border/${FOCUS.width}`)} solid ${colorVar(FOCUS.color)}`, "pointer-events: none",
  ]);
  note("A click on the icon is a click on the button.");
  rule(`${button} > *`, ["pointer-events: none"]);
  rule([button, `${button}::before`], ["transition: none"], "@media (prefers-reduced-motion: reduce)");
  rule(button, ["color: ButtonText"], "@media (forced-colors: active)");
  rule(`${button}:disabled`, ["color: GrayText"], "@media (forced-colors: active)");
  return text();
}

const svelte = (entry) => `<!-- ${header(entry)} -->
<script lang="ts">
  import "./${slugPath(entry.id)}.css";
  import type { ${typeName(entry.id)} } from "./props.ts";

  let {
${entry.api.map((property) => `    ${propOf(property)},`).join("\n")}
  }: ${typeName(entry.id)} = $props();
</script>

<button
  type="button"
  {id}
  {onclick}
  class="${classOf(entry)}"
  data-state={state}
  disabled={state === "disabled"}
  aria-label={accessibleName || undefined}
  aria-describedby={descriptionIds || undefined}
>{@render ${camelName("icon")}?.()}</button>
`;

/** One set. Everything in it follows the size of the button, so an instance may have any size. */
function sets(entry, { own, description }) {
  const { look } = entry;
  const size = own("height");
  return [{
    page: entry.id,
    name: entry.id,
    description,
    axes: { state: states },
    start: { state: states[0] },
    properties: [{ name: "is focused", type: "BOOLEAN", value: false }, { name: "icon", type: "INSTANCE_SWAP" }],
    colorsBy: ["state"],
    colors: Object.fromEntries(states.map((state) => [state,
      Object.fromEntries(places.map((place) => [place, colorAt(look, place, { state })]).map(([place, color]) => [place, color && `color:${color}`]))])),
    frame: { width: size, height: size },
    parts: [
      { type: "halo", name: "halo", share: OUT.halo, fill: "fill", radius: "radius:round",
        onlyIn: { state: states.filter((state) => colorAt(look, "fill", { state })) } },
      { type: "icon", name: "icon", property: "icon", size: "fill", width: "fill", align: "start", color: "text" },
      { type: "ring", name: "focus", shownBy: "is focused", share: OUT.ring, width: `border:${FOCUS.width}`, color: `color:${FOCUS.color}`,
        radius: "radius:round", onlyIn: { state: states.filter((state) => state !== "disabled") } },
    ],
  }];
}

export const innerButton = { css, svelte, sets };
