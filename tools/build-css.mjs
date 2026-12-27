#!/usr/bin/env node
// Projects the canonical token set onto CSS custom properties.
//
//   npm run tokens:css                 write packages/ui/dist/{tokens.css,tokens.json}
//   npm run tokens:css -- --out <dir>  write them somewhere else
//   npm run tokens:css -- --stdout     print the CSS and write nothing
//
// tokens.css also has the sizes of components, which lib/size-css.mjs writes from
// tokens/_density.yaml. Both are what the setting of Stylos gives (lib/setting.mjs), and a
// product with a setting of its own gets the same file with other values.
//
// Built to docs/specs/0007-tokens-to-css.md, which carries the reasoning.
//
// This is a projection of the record, not a second record. It reads
// release inputs locally, including tokens/*.yaml and the geometry rules. Its
// output is not committed. Authored surface profiles in _surface-motion.yaml
// are projected from their explicit records under FND-MOTION-19. Exported values are never improved:
// `radius/round` is 1000px because that is what the token says, and a
// generator that rounds it to 9999px would be a second source of truth.
//
// It refuses to run on a token set that does not pass `npm run tokens:check`.
// That is the whole of its responsibility for a token that disappeared —
// the withdrawal itself is caught at import, where it happens (SPEC 0007 §6).

import { writeFileSync, mkdirSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { validateEffectStyles } from "./lib/effect-styles.mjs";
import { validateSurfaceMotionProfile } from "./lib/surface-motion-profiles.mjs";
import { elevationLayers } from "../packages/engine/src/foundations.mts";
import { cssShadows, emitCss, projectStyles } from "./lib/css-output.mjs";
import { cssMetadata, foundationTokens, foundationsOf, stylesOf } from "./lib/foundation-inputs.mjs";

export * from "./lib/css-values.mjs";
export { claimedHue as claimedGroup } from "./lib/hue-claim.mjs";

/** Where the build writes, unless told otherwise. Not committed. */
export const OUT_DIR = "packages/ui/dist";

// --- The build -------------------------------------------------------------

/**
 * @param {object} input
 * @param {import("./lib/tokens.mjs").Collection[]} input.collections
 * @param {Map} input.naming  tokens/_naming.yaml, parsed
 * @returns {{css: string, manifest: object, errors: string[]}}
 */
export function buildCss({ collections, naming, effectStyles = new Map(), surfaceMotion = null }) {
  const errors = validateEffectStyles(effectStyles, collections);
  if (errors.length) return { css: "", manifest: {}, errors };
  const byName = new Map(collections.map((c) => [c.name, c]));

  // `draws_from` says which primitive collection a semantic one resolves
  // through. This build is its first reader.
  const drawsFrom = new Map(naming.get("draws_from") ?? new Map());
  const paletteName = drawsFrom.get("color");
  if (!paletteName || !byName.has(paletteName)) {
    return {
      css: "",
      manifest: {},
      errors: [
        `tokens/_naming.yaml: draws_from.color names "${paletteName ?? "(nothing)"}", which is ` +
          `not a collection under tokens/. The colour build cannot resolve a slot without it.`,
      ],
    };
  }
  const palette = byName.get(paletteName);
  const color = byName.get("color");
  if (!color) {
    return { css: "", manifest: {}, errors: [`tokens/color.yaml is missing — nothing to scope.`] };
  }

  for (const collection of collections) {
    if (collection === palette || collection === color) continue;
    if (collection.modes.length > 1) {
      errors.push(
        `${collection.name} has modes ${collection.modes.join(", ")} and no rule for emitting ` +
          `them. Only the palette is emitted flat with the mode in the name, and only color is scoped. See SPEC 0007 §4.`
      );
    }
  }
  errors.push(...validateSurfaceMotionProfile(surfaceMotion, collections));
  const values = Object.fromEntries([...palette.tokens].map(([name, token]) => {
    if (token.type !== "color") errors.push(`${paletteName}/${name} is a ${token.type}, and the palette is colour.`);
    return [name, { ...Object.fromEntries(token.values), alpha: Object.fromEntries(token.alpha) }];
  }));
  if (errors.length) return { css: "", manifest: {}, errors };
  const roles = Object.fromEntries([...color.tokens].map(([name, token]) => [name,
    Object.fromEntries(palette.modes.map(mode => [mode, {
      ref: token.ref?.get(mode) ?? token.ref?.get("default"), value: token.values.get(mode),
      alpha: token.alpha.get(mode), generated: token.generated,
    }])),
  ]));
  const foundations = foundationsOf(collections);
  const effects = { styles: stylesOf(effectStyles), elevations: elevationsOf(foundations.effect, errors) };
  return emitCss({ foundations, colors: { palette: values }, semantics: { roles }, effects, surfaceMotion },
    cssMetadata({ collections, naming, effectStyles }), errors);
}

function elevationsOf(effect, errors) {
  try {
    return elevationLayers(effect);
  } catch (error) {
    errors.push(error.message);
    return [];
  }
}

export function composeShadows(effect, errors) {
  return cssShadows(elevationsOf(effect && foundationTokens(effect), errors));
}

export async function main(root, argv) {
  const outIndex = argv.indexOf("--out");
  const out = outIndex === -1 ? OUT_DIR : argv[outIndex + 1];
  const toStdout = argv.includes("--stdout");

  if (outIndex !== -1 && !out) throw new Error(`--out needs a directory`);
  for (const arg of argv) {
    if (arg.startsWith("--") && !["--out", "--stdout"].includes(arg)) {
      throw new Error(`Unknown option "${arg}"`);
    }
  }

  // The release loader runs the token checks before resolution. Write the
  // manifest and CSS from one pass over the same default project.
  const { loadSystemInputs, TODAY } = await import("./lib/engine-inputs.mjs");
  const { expandSetting } = await import("./lib/setting.mjs");
  let output;
  try {
    const { engine, definition, cssMetadata } = loadSystemInputs(root);
    output = projectStyles(engine.resolve(expandSetting(definition, TODAY)), cssMetadata);
  } catch (error) {
    console.error(`FAIL  ${error.message}\nThere is nothing safe to project. Nothing written.`);
    return 1;
  }
  const { css, manifest } = output;

  if (toStdout) {
    process.stdout.write(css);
    return 0;
  }

  const dir = path.isAbsolute(out) ? out : path.join(root, out);
  mkdirSync(dir, { recursive: true });
  writeFileSync(path.join(dir, "tokens.css"), css, "utf8");
  writeFileSync(path.join(dir, "tokens.json"), JSON.stringify(manifest, null, 2) + "\n", "utf8");

  const properties = Object.keys(manifest.properties).length;
  console.error(
    `OK: ${properties} custom properties → ${path.join(out, "tokens.css")} and tokens.json.`
  );
  return 0;
}

const isMain = process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1]);

if (isMain) {
  const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
  main(root, process.argv.slice(2)).then((code) => { process.exitCode = code; }, (error) => {
    console.error(error.message);
    process.exitCode = 1;
  });
}
