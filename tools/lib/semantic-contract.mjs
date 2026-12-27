// The release declares membership. Matching a palette hue never creates a dependency.
export const defaultTones = {
  primary: "indigo", info: "blue", success: "green", warning: "amber", danger: "red", base: "slate",
};

const slots = {};
function register(path, tone, slot = null) {
  slots[path] = { tone, slot };
}
for (const tone of Object.keys(defaultTones)) {
  for (const weight of ["bold", "subtle"]) {
    for (const state of ["default", "hover", "active"]) {
      register(`surface/${weight}/${tone}/${state}`, tone, `surface/${weight}/${state}`);
    }
    register(`surface/${weight}/${tone}/disabled`, "base");
  }
  register(`text/${tone}`, tone, "text");
  register(tone === "base" ? "border/default" : `border/${tone}`, tone, "border");
  if (tone !== "base") register(`background/${tone}`, tone, "background");
}
for (const path of ["text/secondary", "text/tertiary", "text/inverted", "text/static-light", "text/static-dark",
  "text/disabled", "background/secondary", "background/tertiary", "border/secondary"]) register(path, "base");
register("shadow/primary", "primary");
for (const path of ["background/base", "shadow/base", "shadow/backdrop"]) register(path, null);

export function toneSteps(snapshot, tone) {
  const steps = {};
  for (const { path, generated, ref } of snapshot.roles) {
    if (generated || slots[path]?.tone !== tone) continue;
    steps[path] = Object.fromEntries(["light", "dark"].map(mode => {
      const [, hue, step] = (ref[mode] ?? ref.default).split("/");
      if (hue !== defaultTones[tone]) throw new Error(`Unexpected source hue for ${path} (${mode}).`);
      return [mode, step];
    }));
  }
  return steps;
}

export function semanticContract(snapshot, styles) {
  const authored = snapshot.roles.filter(role => !role.generated);
  if (authored.length !== Object.keys(slots).length || authored.some(role => !Object.hasOwn(slots, role.path))) {
    throw new Error("Every authored colour role needs a semantic rule.");
  }
  for (const tone of Object.keys(defaultTones)) toneSteps(snapshot, tone);
  const halo = styles.get("focus/base").layers.find(layer => layer.name === "halo").color;
  return {
    defaults: { ...defaultTones },
    roles: structuredClone(slots),
    opacity: ["shadow/base", "shadow/primary", "shadow/backdrop", "focus/primary"],
    baseTemplates: ["surface/bold/special/{hue}/disabled", "surface/subtle/special/{hue}/disabled"],
    focus: { steps: { light: "900", dark: "800" }, values: Object.fromEntries(halo.values), alpha: halo.alpha },
  };
}
