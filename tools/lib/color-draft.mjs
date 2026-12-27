// Validate a complete editor draft through the same pipeline as a system build.
// No writes: the result can be reviewed or passed to a separate authoring step.
import { loadColorInputs } from './engine-inputs.mjs';
import { MODES, importAssignments, importChanges, exportChanges, scaleRef, withDraftRoles, resolveRole } from './color-changes/model.mjs';
import { validateProjections } from '../../packages/engine/src/colors.mts';
import { validateSpecialScale, withSpecialRoles } from './special-colors.mjs';
import { verifyCanonical } from './verify.mjs';
import { buildCss } from '../build-css.mjs';

export function prepareColorDraft(root, input, options) {
  return renderColorDraft(loadColorInputs(root), input, options);
}

/** Renderers can retain these collections. Never expose a mutable release map through a result. */
export function renderColorDraft(inputs, input, { effectStyles = inputs.effectStyles } = {}) {
  const { snapshot, naming, surfaceMotion, specialScale: source } = inputs;
  const draft = importChanges(snapshot, input);
  const assignments = importAssignments(snapshot, input, draft);
  const patch = exportChanges(snapshot, draft, input.coordinates ?? {}, assignments);
  const outside = validateProjections(draft, patch.coordinates);

  const { collections, palette } = withPalette(inputs, draft);
  const scale = { ...source, roles: source.roles.map(({ template, ref }) => ({ template, ref: assignments.scale[template]
    ? new Map(MODES.map(mode => [mode, scaleRef(snapshot, assignments, template, mode)])) : ref })) };
  const color = collections.find(collection => collection.name === 'color');
  for (const [name, modes] of Object.entries(assignments.roles)) {
    const token = color.tokens.get(name);
    const ref = new Map(MODES.map(mode => [mode, modes[mode] ?? token.ref.get(mode) ?? token.ref.get('default')]));
    color.tokens.set(name, { ...token, ref });
  }
  const problems = { errors: validateSpecialScale(scale, { color, palette, paletteName: 'palette' }), warnings: [] };
  if (problems.errors.length) throw new Error(problems.errors.join('\n'));
  const proposed = collections.map(collection => collection === color ? withSpecialRoles(collection, palette, scale) : collection);
  verifyCanonical({ collections: proposed }, problems);
  if (problems.errors.length) throw new Error(problems.errors.join('\n'));
  const output = buildCss({ collections: proposed, naming, effectStyles, surfaceMotion });
  if (output.errors.length) throw new Error(output.errors.join('\n'));

  const project = withDraftRoles(snapshot, draft, assignments);
  const affected = [];
  for (const role of project.roles) for (const mode of ['light', 'dark']) {
    const after = resolveRole(project, draft, role.path, mode);
    const before = snapshot.roles.some(item => item.path === role.path) ? resolveRole(snapshot, snapshot.palette, role.path, mode) : null;
    if (!before || before.ref !== after.ref || before.value !== after.value || before.alpha !== after.alpha) affected.push({
      path: `color/${role.path}`, mode, ref: after.ref, before: before?.value ?? null,
      after: after.value, alpha: after.alpha, generated: Boolean(role.generated),
    });
  }
  return { snapshot, draft, patch, outside, affected, scale, collections: proposed, css: output.css, manifest: output.manifest };
}

function withPalette(inputs, draft) {
  const collections = structuredClone(inputs.collections);
  const palette = collections.find(collection => collection.name === 'palette');
  palette.tokens = new Map(Object.entries(draft).map(([name, values]) => [name, {
    ...(palette.tokens.get(name) ?? { type: 'color', id: null, scopes: [], alpha: new Map(), ref: null }),
    values: new Map(Object.entries(values)),
  }]));
  return { collections, palette };
}
