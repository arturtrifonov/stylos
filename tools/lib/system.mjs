// A release number alone cannot distinguish two development builds. Compute the ID
// from the release inputs, never the working tree's branch, time or generated files.
// The package carries that ID because consumers have no registry or build tools.
import { createHash } from "node:crypto";
import { readFileSync, readdirSync } from "node:fs";
import path from "node:path";

export function systemOf(root) {
  const { version, stylosBuild, generatorBaseline } = JSON.parse(readFileSync(path.join(root, "package.json"), "utf8"));
  if (stylosBuild) return { version, build: stylosBuild };

  const hash = createHash("sha256");
  function include(name) {
    const bytes = readFileSync(path.join(root, name));
    hash.update(JSON.stringify([name, bytes.length])).update(bytes);
  }
  function visit(directory) {
    for (const item of readdirSync(path.join(root, directory), { withFileTypes: true }).sort((a, b) => a.name < b.name ? -1 : 1)) {
      const file = `${directory}/${item.name}`;
      // The product CLI transports a publication. Keep the offline reader and Vite hashed.
      if (file === "packages/ui/product/cli" || file === "packages/ui/product/cli.mjs") continue;
      if (item.isDirectory()) visit(file);
      else if (/\.(yaml|mjs|mts|svelte|ts|css|svg|woff2|html)$/.test(file)
        && !file.endsWith(".test.mjs") && !file.endsWith("/props.ts") && !file.endsWith("/icon/icons.ts")) include(file);
    }
  }
  // The Figma installer consumes the generated library. Its recipes and serializer stay hashed.
  for (const file of ["package-lock.json", "packages/ui/package.json", "packages/engine/package.json", "figma/text-styles.yaml",
    "tools/build-components.mjs", "tools/build-ui-types.mjs", "tools/build-css.mjs", "tools/build-colors-data.mjs",
    "tools/check-tokens.mjs", "tools/build-ui-components.mjs",
    "tools/build-ui-generator.mjs", "tools/build-ui-icons.mjs", "tools/build-ui-css.mjs", "tools/build-ui-fonts.mjs",
    "tools/build-text-css.mjs", "tools/build-prose-css.mjs"]) include(file);
  for (const directory of ["tokens", "docs/components/registry", "docs/components/families", "tools/lib", "tools/recipes",
    "packages/engine/src", "packages/ui/src", "packages/ui/product", "assets/fonts"]) visit(directory);
  include("assets/icons/manifest.yaml");
  // A single baseline preserves the published identity across the fingerprint scope change.
  const inputs = hash.digest("hex");
  return { version, build: inputs === generatorBaseline?.inputs ? generatorBaseline.build : inputs };
}
