import test from "node:test";
import assert from "node:assert/strict";
import { fileURLToPath } from "node:url";
import { readFileSync } from "node:fs";
import { editPalette } from "../../apps/example/fixtures.mjs";
import { generate, generateRevision } from "./generator.mjs";
import { copyProject, defaultProject, publishRevision, publishedRevision, restoreRevision, saveRevision } from "./project.mjs";
import { configurationOf, resolveConfiguration, resolveRevision } from "./revision.mjs";
import { renderSizes } from "./size-css.mjs";

const root = fileURLToPath(new URL("../../", import.meta.url));
const settings = (number) => JSON.parse(readFileSync(new URL(`../../apps/example/revisions/${number}.json`, import.meta.url)));
const reopen = (value) => JSON.parse(JSON.stringify(value));

test("the built-in project publishes its saved revision and a copy has no live parent", async () => {
  const draft = defaultProject(root);
  assert.throws(() => publishedRevision(draft), /no published/);
  const saved = saveRevision(root, draft);
  assert.throws(() => { saved.revisions[0].configuration.scale.anchor = 34; }, TypeError);
  saved.draft.configuration.scale.anchor = 34;
  const { project: stylos, output } = await publishRevision(root, saved);
  assert.equal(stylos.id, "stylos");
  assert.equal(output.css, (await generate(root, settings(1))).css);
  assert.equal(saved.publishedRevision, null);
  const copy = copyProject(stylos, { id: "another", name: "Another" });
  assert.equal(copy.draft.baseRevision, null);
  assert.equal(copy.draft.projectId, "another");
  assert.throws(() => saveRevision(root, { ...copy, draft: draft.draft }), /another project/);
  assert.equal(copy.draft.configuration.scale.anchor, 40);
  assert.throws(() => copyProject(stylos, { id: "stylos", name: "Copy" }), /new project ID/);
  editPalette(copy.draft.configuration);
  const independent = saveRevision(root, copy);
  assert.equal(independent.revisions[0].parentRevision, null);
  assert.equal(independent.publishedRevision, null);
  assert.equal(stylos.revisions[0].configuration.colors.palette["brick/700"], undefined);
  const changed = await publishRevision(root, saveRevision(root, stylos));
  assert.equal(changed.output.settings.anchor, 34);
  assert.equal((await publishRevision(root, reopen(independent))).output.settings.anchor, 40);
  assert.equal(independent.latestRevision, 1);
});

test("restoring an earlier revision only edits the draft and history survives JSON", async () => {
  const first = saveRevision(root, defaultProject(root));
  first.draft.configuration = configurationOf(root, settings(2));
  const { project, output } = await publishRevision(root, saveRevision(root, first));
  assert.equal(output.css, (await generate(root, settings(2))).css);
  const recovered = restoreRevision(reopen(project), 1);
  assert.equal(recovered.draft.baseRevision, 2);
  assert.deepEqual(recovered.draft.configuration, first.revisions[0].configuration);
  assert.deepEqual(publishedRevision(recovered), project.revisions[1]);
  const third = saveRevision(root, recovered, "Restore 1");
  assert.equal(third.revisions[2].parentRevision, 2);
  assert.equal(third.publishedRevision, 2);
  assert.throws(() => saveRevision(root, { ...third, draft: recovered.draft }), /stale/);
  assert.throws(() => restoreRevision(third, 4), /No revision/);
  assert.equal((await publishRevision(root, third, 1)).project.publishedRevision, 1);
});

test("the saved palette, original coordinates and semantic exceptions reach the same CSS and Figma data", async () => {
  const project = defaultProject(root);
  const config = configurationOf(root, settings(2));
  editPalette(config);
  const role = "surface/bold/primary/default";
  config.colors.roles["border/primary"].light = "palette/mono/black";
  config.colors.roles[role].dark = "palette/indigo/700";
  project.draft.configuration = config;
  const preview = resolveConfiguration(root, config);
  const saved = saveRevision(root, project);
  const record = reopen(saved.revisions[0]);
  assert.deepEqual(record.configuration, config);
  const { library, css } = await generateRevision(root, record);
  assert.equal(preview.css, css);
  assert.ok(css.endsWith(renderSizes(preview.geometry, library.settings)));
  const variables = library.collections.color.variables;
  assert.equal(variables["border/primary"].values[0], "palette.light:mono/black");
  assert.equal(library.settings.tones.primary, "teal");
  assert.deepEqual(variables[role].values, ["palette.light:teal/700", "palette.dark:indigo/700"]);
  assert.deepEqual(variables["surface/bold/danger/default"].values, ["palette.light:rose/600", "palette.dark:brick/700"]);
  assert.equal(variables["text/special/brick"].values[0], "palette.light:brick/800");
  assert.match(css, /--stylos-color-surface-bold-danger-default: var\(--stylos-palette-dark-brick-700\)/);
  assert.ok(css.includes(`--stylos-palette-dark-teal-700: ${config.colors.palette["teal/700"].dark};`));
  assert.equal(library.collections["palette.dark"].variables["teal/700"].values[0], config.colors.palette["teal/700"].dark);
});

test("invalid inputs cannot replace the last publication", async () => {
  const { project } = await publishRevision(root, saveRevision(root, defaultProject(root)));
  const before = publishedRevision(project);
  for (const change of [
    r => { r.version++; },
    r => { r.system.build = "another"; },
    r => { r.parentRevision = 1; },
    r => { r.configuration.colors.roles["border/primary"].dark = "palette/missing/700"; },
    r => { delete r.configuration.colors.specialScale["text/special/{hue}"].light; },
    r => { r.configuration.colors.palette["teal/700"].other = "#ffffff"; },
    r => { r.configuration.colors.coordinates["light:teal/700"] = { space: "oklch", lch: [0, 0, 0] }; },
    r => { r.configuration.scale.anchor = 33; },
  ]) {
    const bad = reopen(before);
    change(bad);
    assert.throws(() => resolveRevision(root, bad));
  }
  const invalid = reopen(saveRevision(root, project));
  invalid.revisions[1].version++;
  await assert.rejects(publishRevision(root, invalid), /Unsupported/);
  assert.deepEqual(publishedRevision(invalid), before);
});

test("save, reopen, publish and restore a revision with a project spacing and icon scale", async () => {
  const first = saveRevision(root, defaultProject(root));
  const original = resolveRevision(root, first.revisions[0]);
  const sizes = ["small", "medium", "large"];
  Object.assign(first.draft.configuration.scale, { spacing: -3, sizes, iconScale: 110 });
  const second = reopen(saveRevision(root, first));
  const { project, output } = await publishRevision(root, second);
  const saved = publishedRevision(project);
  assert.deepEqual(saved.configuration.scale, { anchor: 40, sizeStep: "large", spacing: -3, sizes, iconScale: 110 });
  const product = resolveRevision(root, saved);
  assert.deepEqual(product.geometry.byDensity.regular.components["button/padding"].values, [14, 17, 20]);
  assert.equal(product.geometry.byDensity.regular.components["button/icon"].values[1], 24);
  assert.deepEqual(output.library.settings.sizes, sizes);
  assert.deepEqual(output.library.collections.size.modes, ["medium", "small", "large"]);
  for (const set of output.library.sets) if (set.axes.size) assert.deepEqual(set.axes.size, sizes);
  assert.deepEqual(output.heights.regular, { small: 32, medium: 40, large: 48 });
  assert.doesNotMatch(output.css, /data-size="extra (small|large)"/);
  assert.equal(output.library.settings.iconScale, 110);
  assert.equal(output.library.settings.spacing, -3);
  assert.equal(output.css, product.css);
  assert.ok(output.css.endsWith(renderSizes(product.geometry, output.library.settings)));
  const restored = restoreRevision(project, 1);
  assert.equal(resolveConfiguration(root, restored.draft.configuration).css, original.css);
  assert.deepEqual(publishedRevision(restored), saved);
});
