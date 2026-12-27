// Compile the same look, exceptions and size rows as the CSS/Figma generators.
// Ship plain pairs and text metrics so a browser or installed package needs no registry.
import { FOCUS, MADE_AS, colorAt, valuesOf } from "./look.mjs";
import { loadRegistry } from "./registry.mjs";
import { readBase, buildLadder, sizeRows, SIZES } from "./version.mjs";
import { defaultTones } from "./semantic-contract.mjs";

function semanticPairs() {
  const pairs = [];
  const text = (ink, surface) => pairs.push({ part: `${ink} on ${surface}`, ink, surface, use: "text" });
  for (const role of ["base", "secondary", "tertiary"]) text(`text/${role}`, "background/base");
  for (const tone of Object.keys(defaultTones)) {
    if (tone !== "base") text(`text/${tone}`, `background/${tone}`);
    for (const state of ["default", "hover", "active"]) {
      text("text/inverted", `surface/bold/${tone}/${state}`);
      text(`text/${tone}`, `surface/subtle/${tone}/${state}`);
    }
  }
  return pairs;
}

function componentPairs(entry, base, parent) {
  const { look, id: component } = entry;
  const family = look.made_as;
  const made = MADE_AS[family];
  const pairs = [];
  let cases = made.states.map(state => ({ state }));
  for (const name of ["variant", "tone", "validation", "is selected"]) {
    if (!made.properties.includes(name)) continue;
    cases = cases.flatMap(at => {
      const values = name === "validation" && ["read only", "disabled"].includes(at.state) ? ["off"] : valuesOf(entry, name);
      return values.map(value => ({ ...at, [name]: value }));
    });
  }
  for (const at of cases) {
    const color = place => colorAt(look, place, at);
    const fill = color("fill") ?? parent?.surface ?? null;
    function add(part, ink, surface, use, row) {
      if (!ink) return;
      const metrics = row ? { textRow: look[row], weight: base.measure("font", row === "text_secondary" ? "weight/base" : "weight/emphasis") } : {};
      pairs.push({ component, at: parent ? { parent: parent.id, ...at } : at, part, ink, surface, use: at.state === "disabled" ? "info" : use, ...metrics });
    }
    for (const part of ["text", "placeholder", "text_secondary", "marker"]) {
      if (!made.places.includes(part)) continue;
      if (family === "inner button") add("icon", color(part), fill, "nonText");
      else add(part, color(part), fill, "text", part === "text_secondary" ? part : "text");
    }
    if (family === "select" && !["read only", "disabled"].includes(at.state)) add("arrow", color("text"), fill, "nonText");
    if (at["is selected"] === "true") add("check", color("text"), fill, "nonText");
    if (made.places.includes("mark")) add("validation", color("mark"), color("mark_fill") ?? fill, "nonText");
    // A boundary or a halo may supplement another visible cue. Flag it for review.
    if (made.places.includes("border")) add("border", color("border"), fill, "conditional");
    if (made.places.includes("divider")) add("divider", color("divider"), fill, "conditional");
    if (at.state === "focus") add("halo", "focus/primary", null, "conditional");
    if (family === "option" && at.state !== "disabled") add("focus ring", FOCUS.color, fill, "nonText");
  }
  if (family === "button" || family === "inner button") {
    pairs.push({ component, at: { ...(parent && { parent: parent.id }), state: "focus" }, part: "focus ring", ink: FOCUS.color, surface: parent?.surface ?? null, use: "nonText" });
  }
  return pairs;
}

export function loadContrast(root, collections, { anchors, differences }, system) {
  const base = readBase(collections);
  const pairs = semanticPairs();
  const entries = loadRegistry(root).filter(entry => entry.look);
  for (const entry of entries) {
    pairs.push(...componentPairs(entry, base));
    // A standalone row can be transparent. Inside a known list the panel supplies its surface.
    for (const { id, look } of entries) {
      if (look.option !== entry.id && look.clear !== entry.id) continue;
      const surface = colorAt(look, "fill", { state: "default", validation: "off" });
      if (surface) pairs.push(...componentPairs(entry, base, { id, surface }));
    }
  }
  const names = new Set(pairs.map(pair => pair.textRow).filter(Boolean));
  const textSizes = {};
  for (const anchor of anchors) for (const difference of differences) {
    const ladder = buildLadder(base, { system, anchor, difference });
    const sizes = textSizes[`${anchor}/${difference}`] = {};
    for (const [density, shift] of system.densities) {
      const rows = sizeRows(base, system, { ladder, anchor, shift });
      sizes[density] = Object.fromEntries([...names].map(name =>
        [name, Object.fromEntries(SIZES.map((size, i) => [size, rows.get(name)[i]]))]));
    }
  }
  return { pairs, textSizes };
}
