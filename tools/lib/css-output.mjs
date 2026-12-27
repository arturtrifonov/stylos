// Portable project adapter. Release metadata describes CSS names and provenance only.
import { cssDuration, cssEasing } from "./motion.mjs";
import { PREFIX, FONT_FALLBACKS, property, cssColor, cssNumber, cssTranslucent } from "./css-values.mjs";
import { claimedHue as claimedGroup } from "./hue-claim.mjs";
import { renderSizes } from "./size-css.mjs";

export function renderProjectCss(system, metadata) {
  return projectStyles(system, metadata).css;
}

export function projectStyles(system, metadata) {
  const { css, manifest, errors } = emitCss(system, metadata);
  if (errors.length) throw new Error(errors.join("\n"));
  // Rebind where the size changes. A var() on :root alone would freeze the Medium value.
  const aliases = Object.entries(system.families).flatMap(([family, choice]) => {
    const lines = [];
    if (choice.radius) lines.push(`  ${property(family, "radius")}: var(${property(choice.radius)});`);
    if (choice.shadow === "off") lines.push(`  ${property(family, "shadow")}: none;`);
    return lines;
  });
  const shapes = aliases.length ? `\n:root, [data-density], [data-size] {\n${aliases.join("\n")}\n}\n` : "";
  return { css: `${css}${shapes}\n${renderSizes(system.geometry, system.setting)}`, manifest };
}

export function cssShadows(elevations) {
  return elevations.map(({ level, layers }) => ({
    level, layers: layers.map(({ x, y, blur, spread, color }) =>
      `${x ? `${x}px` : "0"} ${y}px ${blur}px ${spread}px var(${property(color.ref)})`),
  }));
}

export function emitCss({ foundations, colors: { palette }, semantics: { roles }, effects, surfaceMotion },
  { source, drawsFrom, styles }, errors = []) {
  const paletteName = drawsFrom.color;
  const modes = ["light", "dark"];
  /** property name -> where it came from. Also the duplicate-slug check. */
  const manifest = new Map();
  const origin = new Map(); // property -> a human name for the thing that claimed it

  const declare = (name, record, claimant) => {
    const held = origin.get(name);
    if (held !== undefined && held !== claimant) {
      errors.push(
        `two tokens slugify to one custom property "${name}": "${held}" and "${claimant}". ` +
          `The generator does not disambiguate and does not rename — give one of them a ` +
          `different name in Figma.`
      );
      return;
    }
    origin.set(name, claimant);
    manifest.set(name, record);
  };

  // The property a reference resolves to. A reference into the two-mode
  // palette needs the mode in the name; everything else carries it in scope.
  const refProperty = (target, mode, from) => {
    const slash = target.indexOf("/");
    const collection = target.slice(0, slash);
    const tokenPath = target.slice(slash + 1);
    if (collection === paletteName) {
      if (mode === null) {
        errors.push(
          `${from} is emitted unscoped but references "${target}" in the ${paletteName} ` +
            `collection, which has ${modes.length} modes. There is no mode to pick.`
        );
        return null;
      }
      return property(collection, mode, tokenPath);
    }
    return property(collection, tokenPath);
  };

  // --- flat, unscoped: the palette and every single-mode collection --------

  const flat = [];

  // Both palettes, unconditionally, as two independent sets. color.md: "No
  // selector switches them." `hiddenFromPublishing` has no effect here — the
  // whole palette carries it, and the semantic layer resolves through it.
  for (const mode of modes) {
    flat.push(``, `  /* ${paletteName} · ${mode} */`);
    for (const [tokenPath, token] of Object.entries(palette)) {
      const name = property(paletteName, mode, tokenPath);
      declare(
        name,
        { token: `${paletteName}/${tokenPath}`, collection: paletteName, mode },
        `${paletteName}/${tokenPath} (${mode})`
      );
      flat.push(`  ${name}: ${cssColor(token[mode], token.alpha?.[mode])};`);
    }
  }

  // Every collection that does not vary by theme. `color` is the only one
  // that does besides the palette, and it is scoped below.
  for (const [collectionName, tokens] of Object.entries(foundations)) {
    flat.push(``, `  /* ${collectionName} */`);
    for (const [tokenPath, token] of Object.entries(tokens)) {
      const canonical = `${collectionName}/${tokenPath}`;
      const name = property(collectionName, tokenPath);
      const target = token.ref;

      let value = null;
      if (target) {
        const declared = drawsFrom[collectionName];
        if (declared && !target.startsWith(`${declared}/`)) {
          errors.push(
            `${canonical} references "${target}", but tokens/_naming.yaml declares ` +
              `draws_from.${collectionName} = "${declared}". Correct the binding in Figma, ` +
              `or the declaration.`
          );
        }
        const ref = refProperty(target, null, canonical);
        value = ref === null ? null : `var(${ref})`;
      } else if (token.type === "color") {
        value = cssColor(token.value, token.alpha ?? 1);
      } else if (["duration", "easing"].includes(token.type)) {
        try {
          value = (token.type === "duration" ? cssDuration : cssEasing)(token.value);
        } catch (error) {
          errors.push(`${canonical}: ${error.message}`);
        }
      } else if (token.type === "number") {
        value = cssNumber(token.value, tokenPath);
      } else if (token.type === "string") {
        const fallbacks = FONT_FALLBACKS.get(tokenPath);
        if (!fallbacks) {
          errors.push(
            `${canonical} is a string, and the only strings this build knows how to emit are ` +
              `the font families in FONT_FALLBACKS (tools/lib/css-values.mjs). A family with no ` +
              `fallback stack would ship one typeface and no way to degrade — author its ` +
              `stack there, and record it in SPEC 0007 §3.`
          );
        } else {
          value = [`"${token.value}"`, ...fallbacks].join(", ");
        }
      } else {
        errors.push(`${canonical}: no rule for emitting a ${token.type}.`);
      }

      if (value === null) continue;
      declare(name, { token: canonical, collection: collectionName }, canonical);
      flat.push(`  ${name}: ${value};`);
    }
  }

  // Explicit system profiles are authored separately from Figma collections.
  if (surfaceMotion) {
    flat.push("", "  /* surface motion — tokens/_surface-motion.yaml, FND-MOTION-19 */");
    for (const { level, shift, scale } of surfaceMotion.layers) {
      for (const parameter of ["shift", "scale"]) {
        const name = property("motion", `surface/layer-${level}/${parameter}`);
        declare(name, { synthesised: "surface-motion", level, parameter,
          source: "tokens/_surface-motion.yaml", rule: surfaceMotion.source.rule }, `motion/surface/layer-${level}/${parameter}`);
        const value = parameter === "shift"
          ? `var(${refProperty(shift, null, name)})`
          : scale;
        flat.push(`  ${name}: ${value};`);
      }
    }
  }

  // --- per mode, in scope: slots, roles, composed shadows ------------------

  const shadows = cssShadows(effects.elevations);

  /** One scope's body, generated per mode. The name list must not vary by mode. */
  const scopeBody = (mode, { record }) => {
    const lines = [];
    const names = [];

    lines.push(`  /* semantic colour — every role, in every mode */`);
    for (const [tokenPath, pair] of Object.entries(roles)) {
      const token = pair[mode];
      const canonical = `color/${tokenPath}`;
      const name = property("color", tokenPath);
      const target = token.ref;

      let value;
      if (!target) {
        // No role is a literal today — the shadow colours were the last two,
        // and they became references when Figma learned to carry an opacity on
        // a binding. Kept because a literal is still a legal token.
        value = cssColor(token.value, token.alpha ?? 1);
      } else {
        if (!target.startsWith(`${paletteName}/`)) {
          errors.push(
            `${canonical} (${mode}) references "${target}", which is not in ` +
              `"${paletteName}" — the collection tokens/_naming.yaml says color draws from.`
          );
          continue;
        }
        const [group, step] = target.slice(paletteName.length + 1).split("/");
        const claimed = claimedGroup(tokenPath);
        if (claimed !== null && claimed !== group) {
          errors.push(
            `${canonical} (${mode}) resolves into the hue group "${group}", but its name says ` +
              `"${claimed}" — a hue-named role is the hue it names (FND-COLOR-08). Either the ` +
              `binding is wrong, or the role is misnamed.`
          );
          continue;
        }
        const reference = `var(${property(paletteName, mode, `${group}/${step}`)})`;
        // An alpha on the binding travels with it (FND-COLOR-09): the opacity
        // is applied over the palette reference rather than over a copy of the
        // colour, so the step still moves the shadow.
        const alpha = token.alpha;
        value = alpha === undefined || alpha === 1 ? reference : cssTranslucent(reference, alpha);
      }

      names.push(name);
      if (record) {
        const generated = token.generated ?? (token.template ? "tokens/_special.yaml" : null);
        declare(name, {
          token: canonical, collection: "color", scoped: true,
          ...(generated ? { generated } : {}),
        }, canonical);
      }
      lines.push(`  ${name}: ${value};`);
    }

    if (shadows.length > 0) {
      lines.push(``, `  /* shadows — cumulative, composed here (effects.md) */`);
      for (const { level, layers } of shadows) {
        const name = property("shadow", `elevation/${level}`);
        names.push(name);
        if (record) {
          declare(name, { synthesised: "shadow", level, scoped: true }, `shadow/elevation/${level}`);
        }
        lines.push(`  ${name}:`, layers.map((l) => `    ${l}`).join(",\n") + `;`);
      }
    }

    if (Object.keys(effects.styles).length) {
      lines.push(``, `  /* Figma effect styles — tokens/_styles.yaml */`);
      for (const [styleName, style] of Object.entries(effects.styles)) {
        const name = property(styleName);
        names.push(name);
        if (record) declare(name, {
          style: styleName, figma_style: styles[styleName].id, source: styles[styleName].source, scoped: true,
        }, `style/${styleName}`);
        const layers = style.layers.map(layer => {
          const color = layer.color.ref
            ? `var(${refProperty(layer.color.ref, mode, `style/${styleName}`)})`
            : cssColor(layer.color.values[mode].value, layer.color.values[mode].alpha);
          return `${layer.x}px ${layer.y}px ${layer.blur}px ${layer.spread}px ${color}`;
        });
        lines.push(`  ${name}:`, layers.map(layer => `    ${layer}`).join(",\n") + `;`);
      }
    }

    return { lines, names };
  };

  const light = scopeBody("light", { record: true });
  const dark = scopeBody("dark", { record: false });

  // The two scopes must declare the same names. If dark only redeclared the
  // roles that differ, a client override in light would inherit into it.
  if (light.names.join("\n") !== dark.names.join("\n")) {
    const missing = light.names.filter((n) => !dark.names.includes(n));
    const extra = dark.names.filter((n) => !light.names.includes(n));
    errors.push(
      `the light and dark scopes do not declare the same properties` +
        (missing.length ? `; dark is missing ${missing.join(", ")}` : ``) +
        (extra.length ? `; dark declares ${extra.join(", ")} that light does not` : ``) +
        `.`
    );
  }

  const css = [
    `/* Stylos design tokens. GENERATED by tools/build-css.mjs — do not edit.`,
    ` *`,
    ` * Projected from tokens/*.yaml; collections imported ${source.imported} from ${source.figmaFile}.`,
    ` * The name rule, the layering and the theme switch are specified by`,
    ` * docs/specs/0007-tokens-to-css.md. Every name in here is listed in`,
    ` * tokens.json beside the canonical token path it came from.`,
    ` */`,
    ``,
    `:root {`,
    ...flat.slice(1),
    `}`,
    ``,
    `:root {`,
    `  color-scheme: light;`,
    ``,
    ...light.lines,
    `}`,
    ``,
    // The dark body is emitted twice, byte-identical. A selector list would
    // be shorter, and an override targeting one of its two selectors would
    // silently miss the other.
    `@media (prefers-color-scheme: dark) {`,
    `  :root:not([data-theme="light"]) {`,
    `    color-scheme: dark;`,
    ``,
    ...dark.lines.map((l) => (l === "" ? "" : `  ${l}`)),
    `  }`,
    `}`,
    ``,
    // Explicit dark mode also scopes a subtree inside a light page.
    `[data-theme="dark"] {`,
    `  color-scheme: dark;`,
    ``,
    ...dark.lines,
    `}`,
    ``,
  ].join("\n");

  checkEveryVarResolves(css, manifest, errors);
  checkEveryTokenEmitted({ ...foundations, [paletteName]: palette, color: roles }, manifest, errors);

  return {
    css,
    manifest: {
      generator: "tools/build-css.mjs",
      spec: "docs/specs/0007-tokens-to-css.md",
      prefix: PREFIX,
      source: {
        figma_file: source.figmaFile,
        figma_key: source.figmaKey,
        imported: source.imported,
      },
      properties: Object.fromEntries(manifest),
    },
    errors,
  };
}

/** No property may reference a name the file does not define. */
function checkEveryVarResolves(css, manifest, errors) {
  const unresolved = new Set();
  for (const [, name] of css.matchAll(/var\((--[a-z0-9_-]+)\)/g)) {
    if (!manifest.has(name)) unresolved.add(name);
  }
  for (const name of unresolved) {
    errors.push(`${name} is referenced but never declared. The output would resolve to nothing.`);
  }
}

/**
 * Every token becomes a custom property. There is no allowlist and no
 * pruning by current usage — that would make the CSS a function of the
 * component set instead of the token set (SPEC 0007 §5).
 */
function checkEveryTokenEmitted(collections, manifest, errors) {
  const emitted = new Set();
  for (const record of manifest.values()) if (record.token) emitted.add(record.token);

  for (const [collectionName, tokens] of Object.entries(collections)) {
    for (const tokenPath of Object.keys(tokens)) {
      const canonical = `${collectionName}/${tokenPath}`;
      if (!emitted.has(canonical)) {
        errors.push(`${canonical} is in tokens/ and did not reach the CSS.`);
      }
    }
  }
}
