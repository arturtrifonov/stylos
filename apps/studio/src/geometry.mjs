export const labels = { "extra small": "XS", small: "S", medium: "M", large: "L", "extra large": "XL" };
const radiusOf = config => config.corners?.scale ?? 6;

// Removing the last override also removes its optional group.
function replace(record = {}, field, value) {
  const next = { ...record };
  if (value === undefined) delete next[field];
  else next[field] = value;
  return Object.keys(next).length ? next : undefined;
}

const scale = field => (config, value) => config.scale[field] === value
  ? config : { ...config, scale: replace(config.scale, field, value) };
export const anchor = scale("anchor");
export const difference = scale("difference");
const setIcons = scale("iconScale");
export const iconScale = (config, value) => (config.scale.iconScale ?? 100) === value
  ? config : setIcons(config, value === 100 ? undefined : value);
export const sizes = scale("sizes");
const setSpacing = scale("spacing");
export const spacing = (config, value) => value === (config.scale.spacing ?? 0)
  ? config : setSpacing(config, value === 0 ? undefined : value);
export const densities = (config, available) => ({ ...config, density: { available } });
export const radius = (config, value) => value === radiusOf(config)
  ? config : { ...config, corners: { ...config.corners, scale: value } };
export const round = (config, value) => replace(config, "corners", replace(config.corners, "round", value || undefined));

export function family(name, field) {
  return (config, value) => {
    const settings = replace(config.families?.[name], field, value);
    return replace(config, "families", replace(config.families, name, settings));
  };
}

export function toggle(choices, selected, choice) {
  return choices.filter(key => selected.includes(key) !== (key === choice));
}

export function summary(config) {
  const { anchor, difference, iconScale, sizes, spacing = 0 } = config.scale;
  const radius = radiusOf(config);
  const items = [anchor + " px base", Math.round(difference * 100) + "% step",
    sizes?.map(size => labels[size]).join("/") ?? "all sizes",
    (iconScale ?? 100) + "% icons",
    config.density.available.join("/"), "spacing " + spacing,
    (Array.isArray(radius) ? radius.join("/") : radius) + " px radius",
    config.corners?.round ? "Round on" : "Round off"];
  for (const [name, settings] of Object.entries(config.families ?? {})) {
    if (settings.corners && settings.corners !== "inherit") items.push(name + " " + settings.corners);
    if (settings.shadow === "off") items.push(name + " shadow off");
  }
  return items.join(" · ");
}
