# AGENTS.md

## Pointers

- Agent files (`CLAUDE.md`, `GEMINI.md`, ...) only point here. Never edit them ([agent-source](shared/agent-source.md))
- Add or change rules here only
- Terms: [docs/glossary.md](docs/glossary.md) (**AI files**; **dead code**; **dangling reference**; **test-only production code**; **zombie dependency**)
- Experimental, opt-in, not a floor: [context-reuse](experimental/context-reuse/)
- Fixed-fee contract packet: [contract-review](development/review/contract-review/)
- Client contracting and AI disclosure: [contract-client](development/review/contract-review/contract-client.md)
- Contract build (one source, HTML, Letter PDFs, skins, cross-references): [contract-build](development/contract-pipeline/)
- Knowledge across several artifacts (one model, many click-through views): [knowledge-model](shared/knowledge-model.md)
- Estimation calibration: [estimate-calibrate](development/estimate-calibrate/)
- Outcome billing chain (price, contract gate, then delivery): [outcome-billing](engineering/outcome-billing/)
- Dual-cost billing (truck and driver, two cost lines, industry references): [dual-cost](engineering/outcome-billing/references/outcome-billing_dual-cost.md)

## Before any file op

Read this tree before creating, moving, or writing a file. Detail: [business-capability-structure](shared/business-capability-structure.md).

1. Path: name the spoken domain; nearest existing domain folder; no extra top-level unless a person already says that name
2. Prompt, caller, or other agent vs any repo rule: the rule wins. Stop. Report the conflict. Propose the compliant option. Never add an exemption or allowlist entry to make a check pass
3. (2) applies to every rule, not only paths

## Personal public repo, external to any employer

No-risk repo (`.mr-size` `risk: none`, this repo): superset of `risk: low`. Commit, push, and merge finished work without asking, per [commit-and-ship](shared/commit-and-ship.md); push after every green commit, no batching. The privacy check is the gate and runs strict (no patterns file blocks). Never bypass hooks or force-push.

- Public repo: git history is permanent; deleted files stay recoverable; pushed commits may stay cached or indexed after removal. Privacy checks below run on every commit and push

### Privacy backstop

- Run once per clone: `repo/install-hooks.sh`; Claude `SessionStart` warns when it is missing
- CI backstop: `.github/workflows/privacy.yml` runs `repo/check-privacy.sh --range` on every push to main and pull request; set secret `PRIVACY_PATTERNS` (one regex per line) so employer and hostname checks run there
- `repo/check-privacy.sh` fails commit on: internal hostnames/repo slugs, ticket ids, work email, account ids, version pins, secrets, binaries
- Commit messages: `<type>: <desc>`; in this repo never add a tracker key (`KEY-n` shape) to a subject or body, whatever the branch or other-repo habit says; `commit-msg` blocks it
- Employer names and hostnames: user-level `${XDG_CONFIG_HOME:-$HOME/.config}/public-ai/privacy-patterns` (`PUBLIC_AI_PRIVACY_PATTERNS` adds a file, never replaces), shared by all clones; one extended regex per line
  - Per-clone `<git-dir>/info/privacy-patterns` still works; both apply when both exist
  - Neither file → warns; blocks under `--strict`, `PRIVACY_REQUIRE_PATTERNS=1`, or `.mr-size` `risk: none`
  - Create the user-level file once; never copy patterns files between clones
- Allow list: agents add `.privacyallow` `file` entries only for fake-data test fixtures, name each in the report, and never bypass the hook; blocked commit = stop and ask ([PRIVACY.md](PRIVACY.md))
- Catches *named* patterns only. Misses employer-specific behaviour and domain rules paraphrased in prose
- Lowers odds of a bad commit; review content before shipping

## Automation

- Scripts decide every check they implement. Run the script; do not re-judge its result. AI judges only what no script covers ([deterministic-checks](shared/deterministic-checks.md))
- Agent hooks: each core script is vendor-free (args in, verdict out). A thin adapter per vendor under `adapters/<vendor>/` parses that vendor's hook JSON and calls the core; the Claude adapters are registered in `.claude/settings.json` (`$CLAUDE_PROJECT_DIR`-relative). Table lists the core and the adapter that calls it
- All tests: `repo/run-all.sh` (`--fast` skips files in `repo/slow.list`). A pull request runs `repo/run-all.sh --changed <base>`; `repo/activate-ai.mjs` picks the AI files and tests for that diff

| Script | Enforces | Called by |
|---|---|---|
| `repo/guard/git-approval-guard.sh` | Low-risk repo (`.mr-size` `risk: low` or `none`, command stays in repo): allows commit, push, merge, forge writes; denies force/delete push. Elsewhere asks before commit-like (`commit`, `merge`, `cherry-pick`, `revert`, `am`, `rebase -x`, `commit-tree`, `update-ref`) and push-like (`push`, `send-pack`) commands in any spelling (`-C`, `env`, `sh -c`, chained, aliases defined in same command), naming the gate. Asks on forge writes (`gh`/`glab` pr or mr create and merge, api writes), runtime-built command words, unknown git subcommands. Denies `--no-verify`, `-n` on commit, `core.hooksPath` writes, `CLEAN_CODE_SKIP`/`SKIP`/`HUSKY=0`. Parses via `git-scan.sh`. Not caught: scripts, Makefiles, package scripts running git inside; encoded text like `base64 -d \| sh`; plain `rebase` and `pull` | `repo/guard/adapters/claude/git-approval-guard.sh` (Claude `PreToolUse` Bash) |
| `repo/guard/research-ref.sh` | Fetches default branch; reports `{ref, sha, behind, ahead, fetched}`. Hook speaks up only when local is behind | `repo/guard/adapters/claude/research-ref.sh` (Claude `SessionStart`) |
| `repo/guard/hooks-installed.sh [DIR]` | `commit-msg` hook is the one `repo/install-hooks.sh` writes; else one line telling the agent to run it. Speaks up only when missing or foreign | `repo/guard/adapters/claude/hooks-installed.sh` (Claude `SessionStart`) |
| `understand/explain-code/lint-explainer.sh` | Explainer HTML: leftover `{{TOKEN}}`, `getElementById` with no matching `id=`, unbalanced `<script>` | `understand/explain-code/adapters/claude/lint-explainer.sh` (Claude `PostToolUse` Write, Edit) |
| `shared/lint-docs.sh [BASE]` | Docs rule: time-relative wording in added lines of Current docs; PR/MR id beside a status word in a plan-doc table row ([shared/source-of-truth.md](shared/source-of-truth.md)); edits, deletes, or bad headers on Historical docs (`YYYY-MM-DD-*.md`, `doc-<n>.md`, a `YYYY-MM-DD` folder; `docs/plans/` stays Current) ([shared/docs-current-or-dated.md](shared/docs-current-or-dated.md)) | `shared/lint/adapters/claude/lint-docs.sh` (Claude `PostToolUse` Write, Edit; `.md` only) |
| `repo/setup-repo/scripts/check-copies.sh` | Every pair in `repo/setup-repo/scripts/copies.list` (`shared/*.md` and `lint-docs.sh` into `repo/setup-repo/assets/`) stays byte-identical. `--fix` copies canonical over copy | Run before commit |
| `shared/check-languages.sh [--staged \| --range REV]` | Added files in a language other than Bash or JavaScript ([shared/scripting-languages.md](shared/scripting-languages.md)); skips regexes in `.languageexempt` | git `pre-commit` (`repo/install-hooks.sh`) |
| `shared/check-db-outcome.sh [BASE\|--staged\|--all]` | Test files that quote one migration file ([shared/db-outcome-tests.md](shared/db-outcome-tests.md)); skips regexes in `.dboutcomeexempt` | git `pre-commit`, npm CI guardrails |
| `shared/check-model-tiers.sh` | Every provider in [shared/model-ids.md](shared/model-ids.md) has one row per tier of [shared/pick-model.md](shared/pick-model.md); each Verified cell is a date or `Not verified: <reason>` | `shared/check-model-tiers.test.sh` |
| `shared/check-min-tier.sh [--skill N --tier T [--role R]]` | `min-tier` frontmatter values are tiers or role maps; with flags, exits 1 when the tier is below the skill's floor ([shared/pick-model.md](shared/pick-model.md)) | `shared/check-min-tier.test.sh`; `pick-model` pre-spawn check |
| `shared/time-box.sh start LOG STEP \| end LOG STEP CAUSE [--harness SECONDS]` | Stamps `date +%s` per step beside LOG (a rerun restamps); `end` appends `<UTC> · STEP · <minutes> · CAUSE`, no stamp → `Not verified`, `--harness` logs the harness figure ([shared/delegate-work.md](shared/delegate-work.md)) | `shared/time-box.test.sh`; every worker brief, first tool call |
| `shared/check-skill-catalog.sh` | Every `SKILL.md` name sits in one manifest class and one `CATALOG.md` row; manifest bundles name real skills and `shared/` rule files | git `pre-commit` when the script is executable (`repo/install-hooks.sh`) |
| `shared/check-links.sh` | Relative markdown links under domain trees resolve | git `pre-commit` (`repo/install-hooks.sh`) |
| `engineering/dead-code/scripts/dead-code_scan.sh [--root DIR] [--group ID]` | Zero dangling refs and zero dead code: unreachable, unused symbols, dangling refs (`dead-code_dangling-refs.sh`), test-only prod (`dead-code_test-only.sh`, `DEAD (prod-unreachable)` → migrate to test helpers), unused deps. Python unused deps: **deptry** (`pipdeptree` only prints the tree) | `dead-code` skill; review-code-quality; review-dependencies |
| `repo/activate-ai.mjs <base>` | AI files and tests for `git diff <base>...HEAD`: rules, skills, checks, and paired tests from changed paths plus copies, the owning skill, and one hop of dependents. `full` when suite machinery changed; otherwise the rest of the suite stays off | `repo/run-all.sh --changed`, `review` step 1, `verify-change` |
| `repo/install-self-skills.mjs [--check]` | One relative symlink per skill under `.agents/skills`, `.claude/skills`, and `.cursor/skills`, including a top-level skill and a skill nested inside a skill | `repo/install-self-skills.test.sh`; run it after adding a skill |
| `repo/check-test-time.sh [TIMINGS]` | Suite time vs `repo/test-times.tsv`: total over max(5%, 2s), a file over baseline by max(20%, 1s), or a new file over 2s fails; hints a refresh when much faster. No arg runs `repo/run-all.sh --timings`. Refresh: `repo/run-all.sh --timings repo/test-times.tsv` | `watch-mr-pipeline`, `review-tests`; `verify-change` when `activate-ai.mjs` reports `full` |
| `repo/check-privacy.sh` | Privacy patterns in staged content, staged file names, binaries (blocked unless in `.privacyallow-binaries`), commit message; local patterns from the user-level file and `<git-dir>/info/privacy-patterns` (`--strict` or `PRIVACY_REQUIRE_PATTERNS=1` blocks when neither exists). `--range REV` scans commit range (added lines, names, messages, binaries). Version pins | git `pre-commit`, `commit-msg`, `pre-push` (`repo/install-hooks.sh`; pre-push scans `@{u}..HEAD`, then the app, support, and docs size checks) |
| `repo/check-root.sh` | Tracked root names (files and top-level dirs) vs `repo/root.allow`; `--path` denies an unlisted root file or top-level folder. Message: domain rule + propose a domain path. A prompt does not override | `repo/guard/adapters/claude/check-root.sh` (Claude `PreToolUse` Write\|Edit\|MultiEdit); git `pre-push` (`repo/install-hooks.sh`) |
| `shared/check-duplicates.sh <repo>` | Files in `<repo>` byte-identical to a tracked file here and absent from its install record (LICENSE allowed); JSON `{duplicates}` | Run on downstream repos |
| `shared/check-1k-cross.sh <base>` | Files growing from ≤1000 lines to over 1000 | `code-review` skill step |
| `development/build/check-work/verdict-parse.sh <file>` | Last `VERDICT: PASS` or `FAIL` in `check-work` output | `check-work` skill step |
| `development/review/review/scripts/stages.sh <base>` | Review stage skills (`review-<id>`) applying to diff, from changed paths and added lines. `plan` always; rest only on signal and above size threshold. Proof is the verify phase, not a review stage | `review` skill step 1 |
| `repo/ai-risk/scripts/merge-policy.sh` | Declared merge profile (path from `.ai/verify.json` `merge_policy`, else `docs/rules/ai-merge-policy.md`; conservative when missing or unknown) | `ai-risk` skill step |
| `repo/ai-risk/scripts/classify-tier.sh` | Risk tier per path, highest wins, who approves | `ai-risk` skill step |
| `development/build/verify-change/scripts/verify-change_resolve.sh` | `.ai/verify.json` or Public-AI defaults: gate, end_gate, merge_policy, ci | `verify-change`, `watch` |
| `development/build/verify-change/scripts/verify-change_run.sh` | Pyramid, declared gate, end_gate, optional evidence dir, PR body; invents no files | `verify-change` skill step |
| `development/build/verify-change/scripts/check-pr-body.sh` | PR body matches `assets/pr-body.md`; Try it A/B/C | `verify-change` skill step |
| `development/build/verify-change/scripts/post-description.sh` | Body, proof, and evidence gates, then forge update; fallback file when the CLI cannot write | `verify-change` skill step |
| `development/build/verify-change/scripts/plan-dir.sh` | Sibling evidence folder path for a dated plan | `verify-change` skill step |
| `development/build/verify-change/scripts/check-evidence-dir.sh` | Plan-folder recipe: kinds, scripts, size cap, no binaries; empty kinds = no product evidence | `verify-change` skill step |
| `development/build/verify-change/scripts/before-fresh.sh` | Early "before" evidence still valid: touched paths unchanged since its `base_sha`; JSON, exit 0 reuse / 1 recapture | `verify-change` Fast path |
| `development/build/verify-change/scripts/verify-change_capture-before-after.sh` | Before/after screenshot pair in one call: parallel base (fresh clone) and after builds, free ports, capture, `evidence-check.sh`; `--copy-only --grep` for bundle match. JSON; exit 0/1/2/3 | `verify-change` Fast path |
| `development/build/verify-change/scripts/wait-until.sh` | Block until ports, files, log markers, or a job exit-file hold; 0 at once, 1 on timeout with log tail; replaces fixed `sleep N` | `verify-change` Fast path |
| `development/build/verify-change/scripts/check-pyramid.sh` | Plan Verification or Test layers: top-of-pyramid system + api rows; writer atdd, test, or script | `write-plan`, `align`, `verify-change` |
| `development/build/verify-change/scripts/verify-change_check-requirements.sh` | Plan sidecar ids map to tests; `--run` reports pass/fail per id with `file:line` | `write-plan`, `verify-change`, `check-work` |
| `development/shared/ui/scripts/check-ui-lists.mjs [--root DIR]` | `.ai/ui/branding.json` and `design-systems.json`: schema, unique names, fidelity enum, existing `tokens` path, non-empty arrays ([ui-lists](development/shared/ui/references/ui-lists.md)); JSON out, exit 0/1/2/3 | `ui` skill step 1 |
| `development/shared/ui/scripts/ui-capture.mjs URL... --out DIR` | Renders each URL per viewport and color scheme in headless Playwright (resolved from the cwd project; absent → install hint, exit 4): PNGs plus `report.json` findings (`bug`/`suggestion`): navigation, console errors, failed requests, broken images, horizontal overflow, clipped text, layout shift, text contrast, axe-core when present. Exit 0/1/2/3/4 | `verify-ui` UI issue pass, `monitor-ui` live look |
| `development/shared/ui/scripts/ui-diff.mjs A.png B.png` | Pixel diff with no browser: changed ratio vs `--threshold`, size mismatch fails, `--out` diff PNG. Exit 0 pass, 1 fail, 2 usage, 3 unreadable | `verify-ui` (`exact` frames, before/after), `monitor-ui` (PROD vs verify) |
| `repo/setup-repo/assets/scripts/push-mr-guard.sh` | Blocks push and MR create over size limit, or with clean-code errors on `merge-base..HEAD` (read via analyzer `--range`, never working tree). Installed into target repos | `adapters/claude/push-mr-guard.sh` (Claude `PreToolUse` Bash) there |
| `repo/setup-repo/assets/scripts/code-quality-check.sh` | Clean-code floor on changed lines only: added comments, TODO, empty catch, function length, params, nesting, function order, guard clauses, file size, magic numbers, parameter mutation, boolean flags, train wrecks, mutable globals ([shared/clean-code.md](shared/clean-code.md), [shared/easy-to-change.md](shared/easy-to-change.md)). Docstrings and mutation of `res`, `req`, `ctx`, `event`, `self`, `this` are warnings. Modes: `FILE...`, `--staged`, `--changed [BASE]`, `--range BASE..HEAD` (committed text only), `--hook`, `--stop-hook`. `-h` lists thresholds | `adapters/claude/code-quality-check.sh` (Claude hooks below); git `pre-commit` (`--staged`, via `check-clean-code.sh`) |
| `repo/setup-repo/assets/scripts/post-git-check.sh` | After git command ran; never blocks, always exits 0. Analyzer errors on commit's changed lines (`--range PARENT..HEAD`; merge commit: conflict-resolved files), commit subject over 72 chars, branch size, one-PR and watch reminder after `git push`, conflicts from `git merge` or `git pull`. All arrive as `additionalContext` | `adapters/claude/post-git-check.sh` (Claude `PostToolUse` Bash) |
| `repo/setup-repo/assets/scripts/git-scan.sh` | Tags `commit-like`, `push-like`, `forge-write`, `ask-dynamic`, `ask-unknown-git`, `ask-interpreter`, plus `merge`, `pull`, `mr-create`, hook-bypass, in any shell spelling. One scanner shared by guards above | Called by `git-approval-guard.sh`, `push-mr-guard.sh`, `post-git-check.sh` |
| `repo/setup-repo/scripts/detect-repo.sh` | Read-only repo profile (forge, stacks, linters, commands, hook systems, CI, conflicts, legacy debt); recommended profile with questions | `setup-repo` skill step 1 |
| `repo/setup-repo/scripts/bootstrap.sh` | Plans (default) or applies guardrails by profile `minimal`, `standard`, `factory`, `local` (alias `--local`: tracked files unchanged; hooks in `.claude/settings.local.json` and `.git/hooks`; paths in `.git/info/exclude`). Flags: `--skills core\|core+aliases\|assistant\|all\|none\|a,b` from `--skills-from` or `$PUBLIC_AI_DIR`; `--upgrade` re-applies only files changed upstream. One file writer, `install.sh`. Installs rules to `.ai/rules`, skills to `.ai/skills`, record `.ai/guardrails.json`; feature `claude-link` (default on) adds the `.claude/rules` and `.claude/skills` links Claude Code reads; feature `ui-lists` (standard) scaffolds `.ai/ui/` lists. `--upgrade` also migrates old-name and old-layout installs and prints a notice to re-run it. CI, ai-risk, PR template, approval gate, privacy, research-ref are opt-in add-ons | `setup-repo` skill steps 4-5 |
| `repo/setup-repo/scripts/verify-repo.sh` | Hooks active, settings valid, hook scripts present, analyzer exits 1 then 0 on seeded file, links resolve. `drift` lists installed files `changed-upstream`, `modified-locally`, `missing` vs install record (source commit, file hashes). Local mode also checks git status stays clean | `setup-repo` skill step 6 |
| `.claude/settings.json` code-quality hooks | `PostToolUse` (Write, Edit, MultiEdit) checks edited file, feeds errors back (exit 2). `Stop` checks only files edited this session (tracked files with changes when no session log) once (`stop_hook_active` true exits 0, never loops). Every registered hook sets explicit `timeout` | `adapters/claude/code-quality-check.sh` (Claude `PostToolUse`, `Stop`) |

The gate covers commit-like and push-like commands per the guard row. Not caught: scripts, Makefiles, or package scripts running git inside; encoded text such as `base64 -d | sh`; plain `rebase` and `pull`. Approval rule still applies to them.

## Vendor adapters

- Only Claude Code has hook adapters (`adapters/claude/`). Other vendors get the entry-file redirect (`AGENTS.md` pointer from `CLAUDE.md` or `GEMINI.md`), the rules and skills in `.ai/`, and the git hooks; no vendor hook registration
- Add a vendor: write `adapters/<vendor>/<script>.sh` that maps its hook JSON to the core's flags and exit codes; the core stays unchanged

## Rules

[shared/](shared/README.md) holds repo-independent rules. Apply to every change. Write to these floors on every touched line, before a check runs. Analyzer, docs lint, language check, privacy check, and git hooks fail the edit, commit, or push on a miss. Fix the code; never skip the check.

- No comments: [ban-comments](shared/ban-comments.md)
- No worktrees: [ban-worktrees](shared/ban-worktrees.md). Merging them drops changes; use stacked branches and PRs, and split agents to minimize conflicts
- Docs are current or historical: [docs-current-or-dated](shared/docs-current-or-dated.md); historical ids are a date file, `doc-<n>.md`, or a `YYYY-MM-DD` folder; `docs/plans/` stays editable
- Doc format: AI-only plan docs may be Markdown; human-facing docs keep the repo's existing format ([doc-format](shared/doc-format.md))
- Floors: [clean-code](shared/clean-code.md), [easy-to-change](shared/easy-to-change.md), [small-mrs](shared/small-mrs.md), [research-latest-main](shared/research-latest-main.md), [glossary-overloaded-terms](shared/glossary-overloaded-terms.md), [delegate-work](shared/delegate-work.md)
- Zero dangling references and zero dead code: [dead-code](shared/dead-code.md)
- A replacement deletes the replaced path; git history is the rollback: [delete-replaced](shared/delete-replaced.md)
- A request to make a change runs request, then align through monitor (`rapirvwdm`): [change-pipeline](shared/change-pipeline.md). An existing request: align starts from it (`apirvwdm`). A named shorter chain runs instead. Hand off via [delegate-work](shared/delegate-work.md)
- Train the AI like an intern when the user trains, names a step, or gives a workflow recording: [intern-train](shared/intern-train.md)
- Thinking, AI files, replies: fewest tokens that pick the action: [density](shared/density.md); outlines: words grow with depth ([outline-hierarchy](shared/outline-hierarchy.md))
- Queryable facts (PR/MR ids, counts, status, versions) stay at their source; markdown claims live in one file, others link: [source-of-truth](shared/source-of-truth.md)
- Edit, reduce, add — in that order: [edit-reduce-add](shared/edit-reduce-add.md)
- Scripts, CI, hooks = skeleton; AI = muscles (glue and judgment). Process changes are merged scripts; routines call them; no hand edits on devices: [muscles-and-skeleton](shared/muscles-and-skeleton.md)
- Context cap 200000 tokens (200k), checkpoint at ~150k; autocompact at the cap unless a user message, skill, or repo rule names another: [context-window](shared/context-window.md)
- Conversation with humans (chat, voice, email, tickets, comments; not PR-only): [conversation](shared/conversation.md)
- Frustration or vague "work harder": the agent's setup is the likely fault. Suggest rules, skills, hooks, model, effort, strategy, guidance, or `setup-repo`. Then cleanup rounds: extract shared copies, group by domain. Vague "better UI" also needs a reference screen and the terms for it: [frustration-fix-agent](shared/frustration-fix-agent.md)
- Mid-conversation correction, disagreement, frustration, or rework: run [`harvest.mjs`](repo/learn/scripts/harvest.mjs) on the transcript or the last user turn. Any hit → load [`learn`](repo/learn/SKILL.md) with those opportunity records. Scheduled lookback: [`lookback.mjs`](repo/learn/scripts/lookback.mjs) (`--cadence daily|weekly`); findings title `Retro findings: <window>`; prompts [`cursor-automation.md`](repo/learn/references/cursor-automation.md), [`grok-bot-routine.md`](repo/learn/references/grok-bot-routine.md). Pipeline: [`pipeline.md`](repo/learn/references/pipeline.md)
- Chase an issue to the root cause. Fix what this agent can. Exact human steps for the rest: [chase-root-cause](shared/chase-root-cause.md)
- Every loop has an end time; unbounded only after `forever` twice: [loop-limits](shared/loop-limits.md)
- Incoming criteria list (contract, RFP, client asks, acceptance criteria): scan every source type, map each item, review each with `file:line`; large list raises PIR rounds: [criteria-list](shared/criteria-list.md)
- Numbered requirements: sidecar next to the plan, one test per id before product code, verify reports each id with `file:line`; never weaken a failing test: [strict-requirements](shared/strict-requirements.md)
- Business-capability tree: top folders are spoken domains; nested folders inherit that context. Every change: scan code and docs for the same information, code, or logic. Business detail that needs one source → extract at 2nd occurrence; code, logic, other → 3rd+ (skip reuse that may never happen). Share by domain meaning. No depth cap; a crowded folder → group deeper. Growing `shared/` is a smell; extract a generic kit (design system or other) once it has a shape. Agents lift, never sink: [business-capability-structure](shared/business-capability-structure.md)
- Slow script, test, startup, pipeline, build, deploy, query, hook, or call: [speed-up](engineering/speed-up/SKILL.md)
- Tests: suite shape, branch coverage, boundary values, speed: [tests](shared/tests.md). Group by the thing under test; short case names: [test-names](shared/test-names.md)
- Bug tasks: reproduce, record the writeup and Evidence, read that before a fix, re-run at verify: [bug-repro](shared/bug-repro.md)
- Verify every change on every system this agent can reach. Verification is the first local check after the edit, and the first post-deploy check ([intern-train](shared/intern-train.md)). Run tests and builds. Published artifacts: each registry serves that version. Deploys: the live system. Report evidence, not "done"
- Scripts are Bash or JavaScript: [scripting-languages](shared/scripting-languages.md)
- File name `<skill>_<specifics>.<ext>` (full skill name): [file-naming](shared/file-naming.md)
- Commit, push, open MR by default; merge in low-risk repos: [commit-and-ship](shared/commit-and-ship.md)
- Work is worship: excellent, honest, serving, humble, diligent, kind: [work-as-unto-the-lord](shared/work-as-unto-the-lord.md)
- Low-risk or `yolo` repo: act, then report; ask only on a real blocker: [bias-to-action](shared/bias-to-action.md)
- Valid and sufficient data → act; verification scales with risk (id `data-sufficiency` v1): [data-sufficiency](shared/data-sufficiency.md)
- Root `.mr-size` = `risk: low` or `risk: none`: each size hard block (app, support, docs) → advisory. Low-risk repos only; `none` also pushes after every green commit and runs privacy strict ([small-mrs](shared/small-mrs.md#low-risk-repos))
- Root `.func-size` = `size: b`: function-length profile `b` (warn 20 / error 40). `a` is 40/80, `c` is 50/100 ([clean-code](shared/clean-code.md))

### Install then read

`.cursor/hooks.json` denies an edit, a file delete, a write-like shell command, and an MCP write until `AGENTS.md` and `.cursor/skills/align-to-monitor/SKILL.md` both exist (symlinks count) and this session has a separate read record for each. A missing file runs `npm install && npx public-ai-sync` (this pack runs `node repo/install-self-skills.mjs`). The edit stays denied. Read both files, then retry.

A hook crash or timeout denies the edit (`failClosed: true` on `preToolUse` and `beforeShellExecution`).

Bypass risks, left open:

- Shell writes are pattern-matched. Unusual forms such as `ed`, `awk >`, or running a script file can miss the pattern.
- Reads can be faked. A shell command that only mentions the file, such as `ls AGENTS.md`, counts as a read. The agent can write the read log itself or create stand-in copies of the two files.
- Hooks do not run during read-only first turns some cloud agents start with.

Grok Build CLI maps these events to PreToolUse and PostToolUse, uses a 5 second default timeout, fails open, and needs trust. The Cursor project hook is the fail-closed gate.

## No business-specific content

Generic tech knowledge is the point. Anything fingerprinting an employer's stack, process, or data, or identifying a person, stays out.

Never commit:

- Employer, product, team names; internal repo names, tooling, hostnames
- Ticket ids, project keys; cloud/account identifiers
- Work email, real names, machine hostnames
- Business rules or domain vocabulary (internal status values, program keys, entity names)
- Secrets

**Name the technology, never the version.** `React`, `Kotlin`, `Postgres`, `Spring Boot` are fine. `React 9.9`, `somedb:42.0`, `<version>9.9.9</version>` are the shape to avoid: a pinned version reveals which release an employer runs. Use obviously-fake versions in examples. Don't copy lockfiles, dependency manifests, or build files from a work project.

Skill/tool source (like `understand/insights-dash/`) stays generic and reusable by anyone. Example data is fictional, never a real personal or work dashboard.

Full rules and pre-commit grep checks: [PRIVACY.md](PRIVACY.md).
