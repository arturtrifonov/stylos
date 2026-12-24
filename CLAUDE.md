# CLAUDE.md

Working rules for agent sessions in this repository. The flow they implement is normative in [`ARCHITECTURE.md`](ARCHITECTURE.md) §7 and was built by SPEC 0008; the git hooks in `.githooks/` and the shared `.claude/settings.json` are the controls — this file is the guidance.

## Division of labour

**Decisions, specs, architecture and review happen in the decisions session. Implementation happens here, in Claude Code, in a branch.** If a task turns out to need a decision — a new rule, a changed boundary, a versioned contract — the default is that it goes back to a spec, it is not improvised mid-implementation.

**Amended 2026-09-06: a decision may be made in an implementation session when the human makes it there, explicitly.** Early development surfaces contract gaps mid-build constantly, and routing every one through the decisions session is slower than the failure it prevents. The line that may not be crossed is awareness: the agent states the decision being taken, in as many words, before building on it — a decision that passes in the background, implied by a diff, is the thing this rule forbids. The affected spec is amended in the same PR (a dated amendment note, in place), so the paper record never denies the code.

## Git

- **Never commit to `master`. Never `git merge`. Never `git tag`. Never push to `master`.** Work goes to a branch off `master` and reaches it through `gh pr create --draft` and a squash-merge on GitHub, by the acceptance below. Releases are a person's act, made through the release ritual (SPEC 0008 §7) — never by an agent.
- The PR title is the squash commit subject, in the imperative. The PR body holds the `CHANGELOG.md` lines the change earns.
- Head branches are deleted after merge.

**Owner exception, 2026-10-17:** the owner explicitly instructed this session to
merge and release `0.2.0` now, moving all unfinished acceptance to `0.3.0` and the
former proof release to `0.4.0`. The agent may execute this specific
release through GitHub after green CI. The prohibitions on direct master
commits/pushes and local merges/tags remain; this is not standing release authority.

## Stylos from the contract has its own branch

**Added 2026-12-24 — owner decision.** A product will set up its own version of Stylos, and the system will generate the components of that version. This work does not fit into one pull request, so it gathers on the branch `stylos-from-contract`, and `master` does not get it in parts.

- A piece of this work goes to a branch off `stylos-from-contract`, and its pull request has that branch as its base: `gh pr create --draft --base stylos-from-contract`. All other work still starts from `master` and goes there.
- **Keep each pull request small enough to review**: one decision, one part of the generator or one component. Each one passes the acceptance below on its own, with its own review, so nothing waits for a review of the whole.
- Never commit or push to `stylos-from-contract` directly. It changes only by a pull request, as `master` does.
- To bring in new work from `master`, open a pull request from `master` to `stylos-from-contract` and merge it with `--merge` and without `--delete-branch`. A squash would lose the link between the two branches, and the same conflicts would come back each time.
- The owner decides when and how the branch goes to `master`.

## A pull request: draft, then one word to review and merge

**Added 2026-11-16 — owner decision, taken from the flow in `arturtrifonov/dos`.** A pull request is opened as a draft, `gh pr create --draft`. While it is a draft the owner looks at the work and asks for more, and those changes go into the same pull request.

When the work asked for is done, offer the acceptance as the one decision of the turn. The owner's word that the work is ready (ready, take it, out of draft) starts the acceptance, and the agent carries it to the end without them:

1. Mark the pull request ready and ask Codex for a review. Codex reviews only when a comment asks it to; marking ready alone starts nothing.

   ```bash
   gh pr ready <number>
   gh pr comment <number> --body "@codex review"
   ```

   Never write `@codex` in a pull request's description or anywhere else on it but this comment: Codex takes a mention elsewhere as a task and answers that it has no environment.

2. Wait for the review in the background, with Bash `run_in_background`, so that its end wakes the session. Codex keeps a summary comment on the pull request with a `codex-review-state` mark, which names the commit it reviewed and whether the review is completed:

   ```bash
   sha=$(gh pr view <number> --json headRefOid -q .headRefOid)
   for i in $(seq 90); do
     gh api --paginate 'repos/{owner}/{repo}/issues/<number>/comments' \
       --jq '.[] | select(.user.login == "chatgpt-codex-connector[bot]") | .body' \
       | grep -q "\"commit_sha\":\"$sha\"[^}]*\"status\":\"completed\"" && { echo reviewed; exit 0; }
     sleep 20
   done
   echo "no review after 30 minutes"
   ```

3. Read what Codex found: its comments on the pull request, and its review with inline comments when it has findings, `gh api --paginate 'repos/{owner}/{repo}/pulls/<number>/comments'` — every page, because the default is the first 30 comments. Fix what is right, in the same pull request, and run the definition-of-done checks again. Answer in its thread what is not fixed, and why. Do not ask for another review.

4. Merge when nothing is left and CI is green: `gh pr merge <number> --squash --delete-branch`. The owner's word that the work is ready is their call to merge. Then pull `master` in the main checkout if the pull request went to `master` and the checkout is on `master` and clean, and send a push notification that it is merged.

Stop before the merge, tell the owner, and send a push notification, when a finding needs their decision (what the work means, its scope, a design choice, a rule or a contract, anything they asked for), when a check fails or the branch conflicts with its base, or when no review came in 30 minutes.

When the owner says ready without a review, mark the pull request ready and merge it at once, with no comment to Codex and without steps 2 and 3. If they mark it ready on GitHub themselves, do nothing until they write.

This covers the merge of one pull request and nothing else: `git merge`, tags and releases stay as *Git* above states them.

## Definition of done for a pull request

- `npm test`, `npm run validate:registry`, `npm run validate:rules`, `npm run validate:skills` and `npm run tokens:check` all pass — run all five before opening the PR. (`npm test` runs `validate:rules` too; run it on its own when the change touches a guideline.)
- **A rule of the design language is written as a rule block** — an ID, a level, a statement, a `Why:` — in the file of its topic under `docs/foundations/`, `docs/behavior/`, `docs/patterns/` or `docs/content/`. The grammar is [`docs/RULES.md`](docs/RULES.md); it is not a house style but the thing that makes a rule citable and a citation checkable. Cite a rule by ID; never restate one. The wording follows RUL-19.
- **Every document describing a capability the PR changes is corrected in the same PR.** A change to how the system is built touches `ARCHITECTURE.md`; a change to sequence touches `PLAN.md`; a finished spec's row moves to *Built* in `docs/specs/README.md`. A built feature sitting against documents that deny it is the failure this line exists to prevent.
- A `## [Unreleased]` line in `CHANGELOG.md` when the change is worth a release note.
- **Generated output is never edited by hand.** `build/`, `packages/*/dist/`, `tokens/*.yaml` (written by `npm run tokens:import`) and `skills/dist/` change only by rebuilding their source.

## Implementation stack

Component work in `packages/ui` is Svelte 5 with TypeScript ([`ARCHITECTURE.md`](ARCHITECTURE.md) §1, from decision 0002). Use the `sveltejs/ai-tools` plugin and its autofixer for Svelte work — tooling set up by SPEC 0009.
