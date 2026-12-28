# Stylos Design System

A design system for dense, desktop-oriented web product interfaces. Its visual language draws on antiquity, classical architecture and constructed proportion — strict and structural rather than decorative.

Stylos is growing into a shared workspace for design in Figma, frontend development and work with agents. A component contract describes what the web and Figma libraries share. A project chooses the look of the whole system. The goal is for a designer, a developer and an agent to use the same components and know which revision each is working with.

**On the development branch**, eight components already come from their contracts in both libraries. The [local project commands](tools/README.md#local-project-revisions) save and publish revisions for both libraries. The [example product](apps/example/README.md) builds its styles offline from one of them. [Studio](apps/studio/README.md) edits projects locally or on a [private host](deploy/studio/README.md). See the [Studio architecture](docs/studio.md) for the planned tools.

**`0.4.0` is the current release, with a core of 51 components.** Each has a Svelte 5 implementation, independent CSS and a page in the generated workshop, and every contract is ready. [`CHANGELOG.md`](CHANGELOG.md) says what moved and what is known to be limited; the [acceptance record](packages/ui/verification/0.3.0.md) of the first 48 is from `0.3.0`. The package stays private. No full-product accessibility claim follows. What comes next is in [`PLAN.md`](PLAN.md).

| | |
| --- | --- |
| Owner | Artur Trifonov |
| Figma | [Styles](https://www.figma.com/design/2OJYDoTE9EAdQKaJAJK9Kt/Stylos--Styles) · [Components](https://www.figma.com/design/WUc07ZBtjRvypXtsOlbVut/Stylos--Components) · [GUI components](https://www.figma.com/design/vmR8eiLdeZQuEVXokZK57c/Stylos--GUI-components) · [Playground](https://www.figma.com/design/Fx2BP5qzqL9Gkas8JTFKz6/Stylos-Playground) — keys in [`figma/README.md`](figma/README.md) |
| Icons | Current default preset: [Material Symbols Rounded](assets/icons/README.md); Figma still uses the external [Default Kit / Material Icons](https://www.figma.com/design/mal5Fp20UXdswiLoBTVDvI/Default-Kit--Material-Icons) until it is aligned |
| Repository | https://github.com/arturtrifonov/stylos |
| Design tool | Figma |
| Platform | web, desktop-oriented applications |
| Implementation | Svelte 5 |
| License | undecided; unlicensed for external use until chosen |

## Start here

| | |
| --- | --- |
| [`docs/charter.md`](docs/charter.md) | what the system is for, its character, and where its boundaries are |
| [`ARCHITECTURE.md`](ARCHITECTURE.md) | how it is put together — what lives where, and what is currently broken |
| [`docs/studio.md`](docs/studio.md) | the target architecture, the project workspace and how to keep Figma, code and agents aligned |
| [`docs/foundations/`](docs/foundations/README.md) | the rules of the design language |
| [`PLAN.md`](PLAN.md) | what is released, what is worked next and what waits in the queue |

## What is here

```text
docs/          charter, principles, the rules of rules, foundations, component standard and registry
tokens/        the canonical token set, imported from Figma
packages/engine/  @stylos/engine — shared calculations for project configurations
packages/ui/   @stylos/ui — the Svelte 5 component package, built from the registry's contracts
apps/workshop/ the Storybook workshop for @stylos/ui; stories are generated, run locally
apps/example/  a trial product with one screen, which takes its look from a project
apps/figma-plugin/ the Figma plugin that makes the library of a product from the contracts
skills/        Figma Agent skills — modular source, compiled to one importable document
tools/         small dependency-free scripts that build and check the above
assets/        the wordmark and the two self-hosted families, for the generated site
figma/         the hand-drawn libraries, their conventions and the records imported from Figma
```

Each directory has a `README.md` explaining what belongs in it.

## Figma and this repository

Figma holds the *values* — variables and styles — and `tokens/` imports them. It does **not** hold component contracts: those are authored here, and Figma is one implementation of them, checked against them ([`ARCHITECTURE.md`](ARCHITECTURE.md) §1).

The repository **does not write to the library that people draw**. The library that Stylos makes from the contracts, with Button, Button Icon, Button Inner, Label, Input Text, Select, Dropdown and Dropdown Item Default so far, is the opposite: only the generator writes it, and nobody edits it by hand ([`ARCHITECTURE.md`](ARCHITECTURE.md) §1).

Variables move one way. An export is made by hand and read once:

```bash
npm run tokens:import -- ~/Downloads   # export → tokens/
npm run tokens:check                   # verify the record against itself
npm run tokens:report                  # render current values
```

The exported files are not kept — `tokens/*.yaml` is the record, and its history is in git.

## Working on it

Once per clone:

```bash
git config core.hooksPath .githooks
```

A hooks path is not configured by cloning, and the hooks are the guard that binds a hand as well as an agent: no commit on `master`, no push to it outside the release ritual ([`ARCHITECTURE.md`](ARCHITECTURE.md) §7). Work branches from `master` and arrives by pull request.

```bash
npm install
npm test                  # tool tests
npm run build:skills      # skills/src/ → skills/dist/, imported into Figma Agent by hand
npm run validate:registry # component registry: contradictions fail, judgements are reported
npm run build             # → build/, the whole publishable site
npm run dev               # local site at http://127.0.0.1:4173/, rebuilds and reloads on edits
npm run studio            # local Studio at http://127.0.0.1:5174/
npm run studio:package    # standalone owner-only host package in .local/studio-host/
npm run build:publish     # the same, plus Storybook
npm run site:package      # public site with Storybook and a link to /app/
npm run registry:view     # → build/registry.html alone, while editing YAML
npm run components:view   # → build/components/ alone, one page per component
```

`npm run build` produces something uploadable: it writes the front page, the
registry view and every component page, and copies `assets/` in beside them.
`npm run build:publish` is the tree the site is published from — it builds the
workshop first and copies it in;
the [shared host](deploy/studio/README.md) uses `npm run site:package` for the
public site and deploys Studio independently. The last two are the same renderers on
their own, for the loop where a rebuild of 101 pages is not worth waiting
for — they do not copy the fonts, so a page built that way falls back to the
system stack.

Base colours are edited in [Colors](https://colors.arturtrifonov.com), a separate
application in [arturtrifonov/colors](https://github.com/arturtrifonov/colors)
with its server and its Figma plugin. It reads the Stylos snapshot that every
site build publishes at `colors/stylos.json`; a draft it exports comes back here
through `npm run colors:review` ([tokens/README.md](tokens/README.md)).
