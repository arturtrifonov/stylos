// Convert release maps at the file boundary. The two output adapters share
// these values without carrying source files or Figma metadata into the engine.
export function foundationTokens(collection) {
  const mode = collection.modes[0];
  return Object.fromEntries([...collection.tokens].map(([name, token]) => {
    const ref = token.ref?.get(mode) ?? token.ref?.get("default");
    const value = token.values.get(mode);
    return [name, { type: token.type, ...(ref ? { ref } : {}),
      ...(value === undefined ? {} : { value: value instanceof Map ? Object.fromEntries(value) : value }),
      ...(token.alpha?.has(mode) ? { alpha: token.alpha.get(mode) } : {}) }];
  }));
}

export function foundationsOf(collections) {
  const foundations = Object.fromEntries(collections.filter(({ name }) => name !== "palette" && name !== "color")
    .map(collection => [collection.name, foundationTokens(collection)]));
  // Static aliases retain their source and their inspected value. Colour aliases vary by mode.
  for (const token of Object.values(foundations.dimension ?? {})) {
    if (!token.ref?.startsWith("dimension-scale/")) continue;
    const target = foundations["dimension-scale"]?.[token.ref.slice("dimension-scale/".length)];
    // Preserve dangling references for the canonical CSS diagnostics.
    if (target) token.value = target.value;
  }
  return foundations;
}

export function stylesOf(styles) {
  return Object.fromEntries([...styles].map(([name, style]) => [name, {
    layers: style.layers.map(({ x, y, blur, spread, color }) => ({
      x, y, blur, spread, color: color.ref ? { ref: color.ref } : {
        variable: color.variable.toLowerCase(),
        values: Object.fromEntries([...color.values].map(([mode, value]) => [mode, {
          value, alpha: color.alphaByMode?.get(mode) ?? color.alpha,
        }])),
      },
    })),
  }]));
}

export function cssMetadata({ collections, naming, effectStyles }) {
  return {
    source: collections.find(c => c.name === "palette")?.source,
    drawsFrom: Object.fromEntries(naming.get("draws_from") ?? []),
    styles: Object.fromEntries([...effectStyles].map(([name, { id, source }]) => [name, { id, source }])),
  };
}
