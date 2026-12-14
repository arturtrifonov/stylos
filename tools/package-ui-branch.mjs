#!/usr/bin/env node
// Lay out the built `@stylos/ui` as a package root, for the `ui-package` branch
// that Colors installs from git (PLAN.md §4.4, repository move). Run after
// `npm run ui:build`; CI commits the result to the branch on every master push.
import { cpSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export function packageUi(root, out) {
  const source = path.join(root, 'packages/ui');
  if (!existsSync(path.join(source, 'dist/package/index.js'))) throw new Error('Build @stylos/ui first: npm run ui:build.');
  rmSync(out, { recursive: true, force: true });
  mkdirSync(out, { recursive: true });
  for (const entry of ['src', 'dist', 'README.md', 'svelte.config.js', 'stylelint.config.js', 'skill']) {
    if (existsSync(path.join(source, entry))) cpSync(path.join(source, entry), path.join(out, entry), { recursive: true });
  }
  const manifest = JSON.parse(readFileSync(path.join(source, 'package.json'), 'utf8'));
  // An installed package builds nothing: its scripts would reach into this repository.
  delete manifest.scripts;
  delete manifest.devDependencies;
  writeFileSync(path.join(out, 'package.json'), JSON.stringify(manifest, null, 2) + '\n');
  return manifest;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
  const out = process.argv[2];
  if (!out) { console.error('Usage: node tools/package-ui-branch.mjs <directory>'); process.exit(2); }
  const manifest = packageUi(root, path.resolve(out));
  console.log(`${manifest.name} ${manifest.version} laid out in ${out}.`);
}
