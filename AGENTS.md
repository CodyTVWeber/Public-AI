# AGENTS.md

## Pointers

- Agent files (`CLAUDE.md`, `GEMINI.md`, ...) only point here. Never edit them ([agent-source](rules/agent-source.md))
- Add or change rules here only
- Terms: [docs/glossary.md](docs/glossary.md) (**AI files** = files that shape and enforce AI behavior)
- Experimental, opt-in, not a floor: [context-reuse](skills/experimental/context-reuse/)

## Personal public repo, external to any employer

No-risk repo (`.mr-size` `risk: none`, this repo): superset of `risk: low`. Commit, push, and merge finished work without asking, per [commit-and-ship](rules/commit-and-ship.md); push after every green commit, no batching. The privacy check is the gate and runs strict (no patterns file blocks). Never bypass hooks or force-push.

- Public repo: git history is permanent; deleted files stay recoverable; pushed commits may stay cached or indexed after removal. Privacy checks below run on every commit and push

### Privacy backstop

- Run once per clone: `scripts/install-hooks.sh`
- `scripts/check-privacy.sh` fails commit on: internal hostnames/repo slugs, ticket ids, work email, account ids, version pins, secrets, binaries
- Employer names and hostnames: user-level `${XDG_CONFIG_HOME:-$HOME/.config}/public-ai/privacy-patterns` (`PUBLIC_AI_PRIVACY_PATTERNS` adds a file, never replaces), shared by all clones; one extended regex per line
  - Per-clone `<git-dir>/info/privacy-patterns` still works; both apply when both exist
  - Neither file → warns; blocks under `--strict`, `PRIVACY_REQUIRE_PATTERNS=1`, or `.mr-size` `risk: none`
  - Create the user-level file once; never copy patterns files between clones
- Allow list: agents add `.privacyallow` `file` entries only for fake-data test fixtures, name each in the report, and never bypass the hook; blocked commit = stop and ask ([PRIVACY.md](PRIVACY.md))
- Catches *named* patterns only. Misses employer-specific behaviour and domain rules paraphrased in prose
- Lowers odds of a bad commit; review content before shipping

## Automation

- Scripts decide every check they implement. Run the script; do not re-judge its result. AI judges only what no script covers ([deterministic-checks](rules/deterministic-checks.md))
- Agent hooks: each core script is vendor-free (args in, verdict out). A thin adapter per vendor under `adapters/<vendor>/` parses that vendor's hook JSON and calls the core; the Claude adapters are registered in `.claude/settings.json` (`$CLAUDE_PROJECT_DIR`-relative). Table lists the core and the adapter that calls it
- All tests: `scripts/tests/run-all.sh` (`--fast` skips files in `scripts/tests/slow.list`)

| Script | Enforces | Called by |
|---|---|---|
| `scripts/guard/git-approval-guard.sh` | Low-risk repo (`.mr-size` `risk: low` or `none`, command stays in repo): allows commit, push, merge, forge writes; denies force/delete push. Elsewhere asks before commit-like (`commit`, `merge`, `cherry-pick`, `revert`, `am`, `rebase -x`, `commit-tree`, `update-ref`) and push-like (`push`, `send-pack`) commands in any spelling (`-C`, `env`, `sh -c`, chained, aliases defined in same command), naming the gate. Asks on forge writes (`gh`/`glab` pr or mr create and merge, api writes), runtime-built command words, unknown git subcommands. Denies `--no-verify`, `-n` on commit, `core.hooksPath` writes, `CLEAN_CODE_SKIP`/`SKIP`/`HUSKY=0`. Parses via `git-scan.sh`. Not caught: scripts, Makefiles, package scripts running git inside; encoded text like `base64 -d \| sh`; plain `rebase` and `pull` | `scripts/guard/adapters/claude/git-approval-guard.sh` (Claude `PreToolUse` Bash) |
| `scripts/guard/research-ref.sh` | Fetches default branch; reports `{ref, sha, behind, ahead, fetched}`. Hook speaks up only when local is behind | `scripts/guard/adapters/claude/research-ref.sh` (Claude `SessionStart`) |
| `scripts/lint/lint-explainer.sh` | Explainer HTML: leftover `{{TOKEN}}`, `getElementById` with no matching `id=`, unbalanced `<script>` | `scripts/lint/adapters/claude/lint-explainer.sh` (Claude `PostToolUse` Write, Edit) |
| `scripts/lint/lint-docs.sh [BASE]` | Docs rule: time-relative wording in added lines of Current docs; PR/MR id beside a status word in a plan-doc table row ([rules/source-of-truth.md](rules/source-of-truth.md)); edits, deletes, or bad headers on Historical docs (`YYYY-MM-DD-*.md`, `doc-<n>.md`, a `YYYY-MM-DD` folder; `docs/plans/` stays Current) ([rules/docs-current-or-dated.md](rules/docs-current-or-dated.md)) | `scripts/lint/adapters/claude/lint-docs.sh` (Claude `PostToolUse` Write, Edit; `.md` only) |
| `scripts/lint/check-copies.sh` | Every pair in `scripts/lint/copies.list` (`rules/*.md` and `lint-docs.sh` into `skills/repo/setup-repo/assets/`) stays byte-identical. `--fix` copies canonical over copy | Run before commit |
| `scripts/lint/check-model-tiers.sh` | Every provider in [rules/model-ids.md](rules/model-ids.md) has one row per tier of [rules/pick-model.md](rules/pick-model.md); each Verified cell is a date or `Not verified: <reason>` | `scripts/tests/check-model-tiers.test.sh` (repo case) |
| `scripts/lint/check-languages.sh [--staged \| --range REV]` | Added files in a language other than Bash or JavaScript ([rules/scripting-languages.md](rules/scripting-languages.md)); skips regexes in `.languageexempt` | git `pre-commit` (`scripts/install-hooks.sh`) |
| `scripts/lint/check-db-outcome.sh [BASE\|--staged\|--all]` | Test files that quote one migration file ([rules/db-outcome-tests.md](rules/db-outcome-tests.md)); skips regexes in `.dboutcomeexempt` | git `pre-commit`, npm CI guardrails |
| `scripts/lint/check-skill-catalog.sh` | Every `SKILL.md` name sits in one manifest class and one `skills/CATALOG.md` row; manifest bundles name real skills and `rules/` files | git `pre-commit` when the script is executable (`scripts/install-hooks.sh`) |
| `scripts/check-privacy.sh` | Privacy patterns in staged content, staged file names, binaries (blocked unless in `.privacyallow-binaries`), commit message; local patterns from the user-level file and `<git-dir>/info/privacy-patterns` (`--strict` or `PRIVACY_REQUIRE_PATTERNS=1` blocks when neither exists). `--range REV` scans commit range (added lines, names, messages, binaries). Version pins | git `pre-commit`, `commit-msg`, `pre-push` (`scripts/install-hooks.sh`; pre-push scans `@{u}..HEAD`, then the app, support, and docs size checks) |
| `scripts/lint/check-duplicates.sh <repo>` | Files in `<repo>` byte-identical to a tracked file here and absent from its install record (LICENSE allowed); JSON `{duplicates}` | Run on downstream repos |
| `scripts/lint/check-1k-cross.sh <base>` | Files growing from ≤1000 lines to over 1000 | `code-review` skill step |
| `scripts/lint/verdict-parse.sh <file>` | Last `VERDICT: PASS` or `FAIL` in `check-work` output | `check-work` skill step |
| `skills/development/review/review/scripts/stages.sh <base>` | Review stage skills (`review-<id>`) applying to diff, from changed paths and added lines. `plan` always; rest only on signal and above size threshold. Proof is the verify phase, not a review stage | `review` skill step 1 |
| `skills/repo/ai-risk/scripts/merge-policy.sh` | Declared merge profile (conservative when missing or unknown) | `ai-risk` skill step |
| `skills/repo/ai-risk/scripts/classify-tier.sh` | Risk tier per path, highest wins, who approves | `ai-risk` skill step |
| `skills/development/build/verify-change/scripts/check-pr-body.sh` | PR body matches `assets/pr-body.md` | `verify-change` skill step |
| `skills/development/build/verify-change/scripts/plan-dir.sh` | Sibling evidence folder path for a dated plan | `verify-change` skill step |
| `skills/development/build/verify-change/scripts/check-evidence-dir.sh` | Plan-folder recipe: kinds, scripts, size cap, no binaries; empty kinds = no product evidence | `verify-change` skill step |
| `skills/development/build/verify-change/scripts/check-pyramid.sh` | Plan or spec Verification section: top-of-pyramid system + api rows, not unit tests | `write-plan`, `align`, `verify-change` |
| `skills/development/shared/ui/scripts/check-ui-lists.mjs [--root DIR]` | `.ai/ui/branding.json` and `design-systems.json`: schema, unique names, fidelity enum, existing `tokens` path, non-empty arrays ([ui-lists](skills/development/shared/ui/references/ui-lists.md)); JSON out, exit 0/1/2/3 | `ui` skill step 1 |
| `skills/development/shared/ui/scripts/ui-capture.mjs URL... --out DIR` | Renders each URL per viewport and color scheme in headless Playwright (resolved from the cwd project; absent → install hint, exit 4): PNGs plus `report.json` findings (`bug`/`suggestion`): navigation, console errors, failed requests, broken images, horizontal overflow, clipped text, layout shift, text contrast, axe-core when present. Exit 0/1/2/3/4 | `verify-ui` UI issue pass, `monitor-ui` live look |
| `skills/development/shared/ui/scripts/ui-diff.mjs A.png B.png` | Pixel diff with no browser: changed ratio vs `--threshold`, size mismatch fails, `--out` diff PNG. Exit 0 pass, 1 fail, 2 usage, 3 unreadable | `verify-ui` (`exact` frames, before/after), `monitor-ui` (PROD vs verify) |
| `skills/repo/setup-repo/assets/scripts/push-mr-guard.sh` | Blocks push and MR create over size limit, or with clean-code errors on `merge-base..HEAD` (read via analyzer `--range`, never working tree). Installed into target repos | `adapters/claude/push-mr-guard.sh` (Claude `PreToolUse` Bash) there |
| `skills/repo/setup-repo/assets/scripts/code-quality-check.sh` | Clean-code floor on changed lines only: added comments, TODO, empty catch, function length, params, nesting, function order, guard clauses, file size, magic numbers, parameter mutation, boolean flags, train wrecks, mutable globals ([rules/clean-code.md](rules/clean-code.md), [rules/easy-to-change.md](rules/easy-to-change.md)). Docstrings and mutation of `res`, `req`, `ctx`, `event`, `self`, `this` are warnings. Modes: `FILE...`, `--staged`, `--changed [BASE]`, `--range BASE..HEAD` (committed text only), `--hook`, `--stop-hook`. `-h` lists thresholds | `adapters/claude/code-quality-check.sh` (Claude hooks below); git `pre-commit` (`--staged`, via `check-clean-code.sh`) |
| `skills/repo/setup-repo/assets/scripts/post-git-check.sh` | After git command ran; never blocks, always exits 0. Analyzer errors on commit's changed lines (`--range PARENT..HEAD`; merge commit: conflict-resolved files), commit subject over 72 chars, branch size, one-PR and watch reminder after `git push`, conflicts from `git merge` or `git pull`. All arrive as `additionalContext` | `adapters/claude/post-git-check.sh` (Claude `PostToolUse` Bash) |
| `skills/repo/setup-repo/assets/scripts/git-scan.sh` | Tags `commit-like`, `push-like`, `forge-write`, `ask-dynamic`, `ask-unknown-git`, `ask-interpreter`, plus `merge`, `pull`, `mr-create`, hook-bypass, in any shell spelling. One scanner shared by guards above | Called by `git-approval-guard.sh`, `push-mr-guard.sh`, `post-git-check.sh` |
| `skills/repo/setup-repo/scripts/detect-repo.sh` | Read-only repo profile (forge, stacks, linters, commands, hook systems, CI, conflicts, legacy debt); recommended profile with questions | `setup-repo` skill step 1 |
| `skills/repo/setup-repo/scripts/bootstrap.sh` | Plans (default) or applies guardrails by profile `minimal`, `standard`, `factory`, `local` (alias `--local`: tracked files unchanged; hooks in `.claude/settings.local.json` and `.git/hooks`; paths in `.git/info/exclude`). Flags: `--skills core\|core+aliases\|assistant\|all\|none\|a,b` from `--skills-from` or `$PUBLIC_AI_DIR`; `--upgrade` re-applies only files changed upstream. One file writer, `install.sh`. Installs rules to `.ai/rules`, skills to `.ai/skills`, record `.ai/guardrails.json`; feature `claude-link` (default on) adds the `.claude/rules` and `.claude/skills` links Claude Code reads; feature `ui-lists` (standard) scaffolds `.ai/ui/` lists. `--upgrade` also migrates old-name and old-layout installs and prints a notice to re-run it. CI, ai-risk, PR template, approval gate, privacy, research-ref are opt-in add-ons | `setup-repo` skill steps 4-5 |
| `skills/repo/setup-repo/scripts/verify-repo.sh` | Hooks active, settings valid, hook scripts present, analyzer exits 1 then 0 on seeded file, links resolve. `drift` lists installed files `changed-upstream`, `modified-locally`, `missing` vs install record (source commit, file hashes). Local mode also checks git status stays clean | `setup-repo` skill step 6 |
| `.claude/settings.json` code-quality hooks | `PostToolUse` (Write, Edit, MultiEdit) checks edited file, feeds errors back (exit 2). `Stop` checks only files edited this session (tracked files with changes when no session log) once (`stop_hook_active` true exits 0, never loops). Every registered hook sets explicit `timeout` | `adapters/claude/code-quality-check.sh` (Claude `PostToolUse`, `Stop`) |

The gate covers commit-like and push-like commands per the guard row. Not caught: scripts, Makefiles, or package scripts running git inside; encoded text such as `base64 -d | sh`; plain `rebase` and `pull`. Approval rule still applies to them.

## Vendor adapters

- Only Claude Code has hook adapters (`adapters/claude/`). Other vendors get the entry-file redirect (`AGENTS.md` pointer from `CLAUDE.md` or `GEMINI.md`), the rules and skills in `.ai/`, and the git hooks; no vendor hook registration
- Add a vendor: write `adapters/<vendor>/<script>.sh` that maps its hook JSON to the core's flags and exit codes; the core stays unchanged

## Rules

[rules/](rules/README.md) holds repo-independent rules. Apply to every change. Write to these floors on every touched line, before a check runs. Analyzer, docs lint, language check, privacy check, and git hooks fail the edit, commit, or push on a miss. Fix the code; never skip the check.

- No comments: [ban-comments](rules/ban-comments.md)
- No worktrees: [ban-worktrees](rules/ban-worktrees.md). Merging them drops changes; use stacked branches and PRs, and split agents to minimize conflicts
- Docs are current or historical: [docs-current-or-dated](rules/docs-current-or-dated.md); historical ids are a date file, `doc-<n>.md`, or a `YYYY-MM-DD` folder; `docs/plans/` stays editable
- Floors: [clean-code](rules/clean-code.md), [easy-to-change](rules/easy-to-change.md), [small-mrs](rules/small-mrs.md), [research-latest-main](rules/research-latest-main.md), [glossary-overloaded-terms](rules/glossary-overloaded-terms.md), [delegate-work](rules/delegate-work.md)
- Default: do not implement. Plan (`write-plan` / `plan`), then load `implement` (spawns workers): [delegate-work](rules/delegate-work.md)
- Thinking, AI files, replies: fewest tokens that pick the action: [density](rules/density.md); outlines: words grow with depth ([outline-hierarchy](rules/outline-hierarchy.md))
- Queryable facts (PR/MR ids, counts, status, versions) stay at their source; link or query, never copy: [source-of-truth](rules/source-of-truth.md)
- Scripts, CI, hooks = skeleton; AI = muscles (glue and judgment): [muscles-and-skeleton](rules/muscles-and-skeleton.md)
- Context cap 200000 tokens (200k), checkpoint at ~150k; autocompact at the cap unless a user message, skill, or repo rule names another: [context-window](rules/context-window.md)
- Conversation with humans (chat, voice, email, tickets, comments; not PR-only): [conversation](rules/conversation.md)
- Frustration or vague "work harder": the agent's setup is the likely fault. Suggest rules, skills, hooks, model, effort, strategy, guidance, or `setup-repo`. Then cleanup rounds: extract shared copies, group by domain. Vague "better UI" also needs a reference screen and the terms for it: [frustration-fix-agent](rules/frustration-fix-agent.md)
- Chase an issue to the root cause. Fix what this agent can. Exact human steps for the rest: [chase-root-cause](rules/chase-root-cause.md)
- Every loop has an end time; unbounded only after `forever` twice: [loop-limits](rules/loop-limits.md)
- Business-capability tree: top folders are spoken domains; nested folders inherit that context. Same part, 2 consumers → lift guideline into `shared/`; 3 → near-hard. No depth cap; a crowded folder → group deeper. Growing `shared/` is a smell; extract a generic kit (design system or other) once it has a shape. Agents lift, never sink: [business-capability-structure](rules/business-capability-structure.md)
- Tests: group by the thing under test, short case names that never repeat the group: [test-names](rules/test-names.md)
- Scripts are Bash or JavaScript: [scripting-languages](rules/scripting-languages.md)
- Commit, push, open MR by default; merge in low-risk repos: [commit-and-ship](rules/commit-and-ship.md)
- Work is worship: excellent, honest, serving, humble, diligent, kind: [work-as-unto-the-lord](rules/work-as-unto-the-lord.md)
- Low-risk or `yolo` repo: act, then report; ask only on a real blocker: [bias-to-action](rules/bias-to-action.md)
- Root `.mr-size` = `risk: low` or `risk: none`: each size hard block (app, support, docs) → advisory. Low-risk repos only; `none` also pushes after every green commit and runs privacy strict ([small-mrs](rules/small-mrs.md#low-risk-repos))
- Root `.func-size` = `size: b`: function-length profile `b` (warn 20 / error 40). `a` is 40/80, `c` is 50/100 ([clean-code](rules/clean-code.md))

## No business-specific content

Generic tech knowledge is the point. Anything fingerprinting an employer's stack, process, or data, or identifying a person, stays out.

Never commit:

- Employer, product, team names; internal repo names, tooling, hostnames
- Ticket ids, project keys; cloud/account identifiers
- Work email, real names, machine hostnames
- Business rules or domain vocabulary (internal status values, program keys, entity names)
- Secrets

**Name the technology, never the version.** `React`, `Kotlin`, `Postgres`, `Spring Boot` are fine. `React 9.9`, `somedb:42.0`, `<version>9.9.9</version>` are the shape to avoid: a pinned version reveals which release an employer runs. Use obviously-fake versions in examples. Don't copy lockfiles, dependency manifests, or build files from a work project.

Skill/tool source (like `skills/understand/insights-dash/`) stays generic and reusable by anyone. Example data is fictional, never a real personal or work dashboard.

Full rules and pre-commit grep checks: [PRIVACY.md](PRIVACY.md).
