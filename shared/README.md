# Rules

Canonical, repo-independent rules. Copy into any project's `.ai/rules/`, or bootstrap a whole repo with `repo/setup-repo/scripts/bootstrap.sh <repo>` (`detect-repo.sh` first).

| Rule | One line | Enforced by |
| --- | --- | --- |
| [ban-comments.md](ban-comments.md) | No comments; self-documenting code only; rewrite if a comment would explain it. Machine-read lines only. | `code-quality-check.sh` (agent hooks, pre-commit), `check-clean-code.sh`, `shared/lint-clean-code.sh` |
| [ban-worktrees.md](ban-worktrees.md) | Never create, use, or merge git worktrees; merges drop changes. | agent judgment; `setup-repo` copies into `.ai/rules/` |
| [docs-current-or-dated.md](docs-current-or-dated.md) | Docs are current or historical; standing scripts in `scripts/`, one-offs in dated folders. | `shared/lint-docs.sh` |
| [doc-format.md](doc-format.md) | AI-only plans may be Markdown; human-facing docs keep the repo's existing format. | agent judgment |
| [clean-code.md](clean-code.md) | Portable floor: size, order, nesting, params (4+ redesign), naming. | `code-quality-check.sh` (agent hooks, pre-commit), linters in `repo/setup-repo/assets/lint/` |
| [dead-code.md](dead-code.md) | Zero dangling references and zero dead code (unreachable, unused symbols, dangling refs, test-only prod, unused deps). | `dead-code` skill scripts; review-code-quality, review-logic, review-dependencies, review-tests |
| [delete-replaced.md](delete-replaced.md) | A replacement deletes the replaced path; a migrate verifies create, read, update, and delete each on the replacement. | agent judgment; `setup-repo` copies into `.ai/rules/` |
| [easy-to-change.md](easy-to-change.md) | One reason to change touches one place. | `code-quality-check.sh` (`train-wreck`, `mutable-global`); `easy-to-change` skill for the rest |
| [edit-reduce-add.md](edit-reduce-add.md) | Edit, reduce, add — in that order. Adding is last resort. Folds into docs: reduce first, net words ≤ 0, generalize, refs. | `shared/growth-check.sh`; agent judgment; `setup-repo` copies into `.ai/rules/` |
| [muscles-and-skeleton.md](muscles-and-skeleton.md) | Skeleton (scripts/CI/hooks) first; decision models connect to muscles (AI judgment). Process changes are merged scripts; routines call them; no hand edits on devices. | review, when writing skills / rules / hooks |
| [deterministic-checks.md](deterministic-checks.md) | Scripts decide mechanical checks. AI judges only the gaps. | the scripts that file names |
| [avoid-approval-commands.md](avoid-approval-commands.md) | Commands (and names shadowing them, e.g. `snap`) that prompt for approval; alternatives. | always |
| [density.md](density.md) | Thinking, AI files, replies: fewest tokens that still pick the action; reply caps. | review |
| [source-of-truth.md](source-of-truth.md) | One claim per markdown file; link or query; never copy ids, counts, status, versions, or guidance into a second doc. | `shared/lint-docs.sh`, review |
| [knowledge-model.md](knowledge-model.md) | Knowledge across artifacts: generic reference system (kinds found by repetition, ids, anchors and mentions, back-links, OK/DANGLING/DUPLICATE checks, click-through views); kit in `shared/knowledge/`. | review; `shared/knowledge` tests; consumer: contract-pipeline |
| [outline-hierarchy.md](outline-hierarchy.md) | Outlines: fewest words up top, specifics in subpoints; a parent is shorter than its children. | review |
| [context-window.md](context-window.md) | Working context cap 200k tokens, checkpoint at ~150k; autocompact at the cap unless a closer instruction names another. | agent judgment |
| [agent-neutral-names.md](agent-neutral-names.md) | Name generic assets for the job, not a vendor. | review |
| [vendor-neutral.md](vendor-neutral.md) | Pack text stays free of host/BaaS/payments product names, vendor APIs, secrets, SDKs, and consumer project ids; adapters live in consumers. | `repo/check-vendor-specificity.sh` |
| [stack-paths.md](stack-paths.md) | Consumer `.ai/stack-paths.json` lists product-specific migration, edge, and CI path layouts; pack defaults stay generic. | `shared/stack-paths.mjs`; db-outcome, diff-scope |
| [agent-source.md](agent-source.md) | Edit `AGENTS.md` only. Vendor files redirect there. | review |
| [small-mrs.md](small-mrs.md) | One concern per MR; `repo_type` selects standard, documentation, or risk-based slicing. | `check-mr-size.sh`, `pre-push-gate.sh` |
| [dark-page.md](dark-page.md) | Prove a UI feature on a hidden page or developer menu, then move it. | agent judgment |
| [dark-endpoint.md](dark-endpoint.md) | Prove an endpoint by direct API call, then move it. | agent judgment |
| [../repo/guard/research-latest-main.md](../repo/guard/research-latest-main.md) | Research from the fetched default branch. | `repo/guard/research-ref.sh` |
| [glossary-overloaded-terms.md](glossary-overloaded-terms.md) | One glossary entry per term with two meanings; list misleading code names. | review, plan check |
| [scripting-languages.md](scripting-languages.md) | Scripts are Bash or JavaScript; deps pinned and locked. | `shared/check-languages.sh` (git `pre-commit`) |
| [file-naming.md](file-naming.md) | File name = `<skill>_<specifics>.<ext>`; shared files take the owning domain's name; fixed-name exemptions. | review |
| [db-outcome-tests.md](db-outcome-tests.md) | Database tests query after every migration; not one migration file quote. | `shared/check-db-outcome.sh` (git `pre-commit`, CI) |
| [test-names.md](test-names.md) | Group tests by the thing under test; short case names that never repeat the group. | review (`review-tests`) |
| [tests.md](tests.md) | Suite shape, branch coverage (optional percentage gate as repo config), realistic human/network paths, boundary values, speed, and change-aware suite selection. | review (`review-tests`); plan case words in `check-pyramid.sh`; `shared/select-suites.mjs` |
| [bug-repro.md](bug-repro.md) | Bug writeup, Evidence location, read-before-fix, re-run at verify. | `development/plan/align/scripts/check-bug-writeup.sh`; align, write-plan, implement, verify-change |
| [delegate-work.md](delegate-work.md) | Plan, then hand off via `implement` (spawns) or `write-plan` / `plan`. Lead does not implement inline. Low-urgency bot-to-bot notices queue until wake. | review |
| [change-pipeline.md](change-pipeline.md) | A change runs align through deploy ([Flow](../development/chains/README.md#flow)). Repo `profile` on `.ai/verify.json` sets the default chain; shorter only when named. Small eligible work: [fast-track](fast-track.md). Stage depth: [tier-depth](tier-depth.md). | agent judgment; `verify-change_resolve.sh`; `tier-depth.sh` |
| [fast-track.md](fast-track.md) | Small low-tier allowlisted change: implement → scripts/CI → merge; skips align/plan/multi-critic/watch; keeps hooks/CI and post-merge monitor. | `repo/ai-risk/scripts/fast-track.sh` |
| [tier-depth.md](tier-depth.md) | One depth per stage (`fast` / `low` / `medium` / `high`) from classify-tier plus fast-track; scales AI/human evidence; hooks/CI and post-merge monitor stay on. | `repo/ai-risk/scripts/tier-depth.sh`; agent judgment |
| [intern-train.md](intern-train.md) | Four intern steps to train the AI; verify first locally and after deploy. | agent judgment; `intern-train` skill |
| [local-stack.md](local-stack.md) | Building and running a multi-service app locally: skip tests in run builds, one build owner, durable scripts, paired start and stop. | agent judgment |
| [run-modes.md](run-modes.md) | One engine + presets (`dev-mock` default) + actions; human-first README boot section; CI smoke = `preview-mock`. | `shared/check-run-modes.sh` (app repos) |
| [pick-model.md](pick-model.md) | Before every spawn, pick a generic tier (`smart`, `standard`, `fast`) and effort by job; never inherit the parent's model. Modes: `eco-model` (tier down), `eco-effort` (effort down), `eco-full` (both). | agent judgment; `shared/resolve-model-tier.sh`; `shared/check-min-tier.sh` |
| [model-ids.md](model-ids.md) | Tier → model id per provider and host, each row dated or `Not verified:`. | `shared/check-model-tiers.sh` |
| [frustration-fix-agent.md](frustration-fix-agent.md) | Frustration or vague "work harder" → setup tweak, then cleanup rounds (extract copies, domain grouping). | agent judgment |
| [business-capability-structure.md](business-capability-structure.md) | Business-capability tree; scan-then-extract DRY (UI blocks and business detail at 2, other code at 3+); nest when a folder is crowded (no depth cap); extract generic kits from `shared/`; agents lift, never sink; instruction never overrides a rule. | `repo/check-root.sh` (Claude PreToolUse `--path`; git `pre-push`) |
| [skills-tree.md](skills-tree.md) | Skill domains, nodes, edges at the pack root; inherits the parent rule. | review, `shared/check-links.sh` |
| [automations.md](automations.md) | Shared scheduled or triggered agent automations detect and emit intake signals. Job file links here. | agent judgment |
| [conversation.md](conversation.md) | Human interaction on every channel; index into `conversation/`. Not PR-body-only. | agent judgment |
| [bias-to-action.md](bias-to-action.md) | Low-risk or `yolo` repo: ship without confirmation; search context before any ask; ask only on a real blocker; filter answered asks. | agent judgment; `bias-to-action_filter-asks.mjs` |
| [data-sufficiency.md](data-sufficiency.md) | Id `data-sufficiency` v1: valid and sufficient data → act; verification scales with risk (low: as-is; high: one pass, never a loop). | agent judgment |
| [layered-judgment.md](layered-judgment.md) | Id `layered-judgment` v3: any checking/processing — skeleton → connector → cheaper model → expensive/human; experiment every layer on a sample before rely (incl. deterministic and weaker models; false calls); keep only when helpful; then codify. | agent judgment |
| [secure-by-default.md](secure-by-default.md) | Resources default private / secure settings on; open only what is needed; short-lived signed access fine; replace protection with no unprotected window; public or anonymous access needs a documented opt-in. Includes Edge Functions service-to-service opaque secrets (`verify_jwt = false` + handler secret check) and user-JWT default. | `shared/check-default-deny.sh`; agent judgment; `review-security` |
| [graceful-change.md](graceful-change.md) | High-risk work splits into reversible expand, migrate, and contract steps; protection swaps link secure-by-default; hosted DB apply points at hosted-database-changes. | `classify-tier.sh`; write-plan; review-data; fast-track eligibility |
| [hosted-database-changes.md](hosted-database-changes.md) | Hosted DB changes (migrations, seeds, backfills, functions, jobs, env settings): pipeline only; immutable history; credentials; gates; repair; drift; structural seed only. | `repo/ai-risk/scripts/check-migration-repair.sh`; release-pipeline; shipping; merge-policy |
| [over-logging.md](over-logging.md) | Default to over-logging with context; never under-log; redact secrets/PII; insert-only sinks; auth on logging endpoints; rate-limit, dedupe, size caps; feeds monitor, intake, and post-deploy verify. | agent judgment; `setup-repo` copies into `.ai/rules/` |
| [recoverable-change.md](recoverable-change.md) | Medium and high changes, after tests pass: isolated local bubble, evidence, backup of each deployed environment, then read-only monitor. | `repo/ai-risk/scripts/check-backup-evidence.sh`; `verify-change`; `monitor` |
| [memory-hygiene.md](memory-hygiene.md) | Cleanup kinds: memory files, AI files (bots and other AI files), short-lived rules. Occasion-end rule cleanup; periodic removal of anything irrelevant. | agent judgment |
| [chase-root-cause.md](chase-root-cause.md) | Follow an issue to the root cause; fix what this agent can; exact human steps for the rest. | agent judgment |
| [loop-limits.md](loop-limits.md) | Every loop has an end time; `forever` only when said twice. | `chains_args.sh`, `chains_state.sh`, `window.sh` |
| [criteria-list.md](criteria-list.md) | Incoming criteria list: scan every source type, map each item, review cites `file:line`; large list raises PIR rounds. | `write-plan_check-criteria.sh`, `review_check-criteria.sh`, `chains_defaults.sh` |
| [strict-requirements.md](strict-requirements.md) | Numbered requirements: sidecar, one test per id before product code, verify pass/fail with `file:line`. | `verify-change_check-requirements.sh` |
| [work-as-unto-the-lord.md](work-as-unto-the-lord.md) | Work as worship: excellence, honest reports, service, humility, diligence, kindness. No preaching in work output. | agent judgment |

`conversation/` holds [examples.md](conversation/examples.md), [teaching-mode.md](conversation/teaching-mode.md), [external-system-writes.md](conversation/external-system-writes.md), [people.md](conversation/people.md), [vernacular.md](conversation/vernacular.md) — same enforcement: agent judgment.

`repo/setup-repo/scripts/install.sh` installs these rules and `shared/conversation/` straight from here; there is no second copy.
- [avoid-approval-commands](avoid-approval-commands.md) — commands and names that prompt; use the alternative
- [density](density.md) — thinking, AI files, replies: fewest tokens that still pick the action
- [commit-and-ship](commit-and-ship.md) — commit small, push every commit; suites on push/CI; merge by risk tier

## Checks

| Tool | Role |
| --- | --- |
| [check-import-cycles.sh](check-import-cycles.sh) | Code-file import cycles (JS/TS, Kotlin, Java, Python, C#). Sync ships `shared/`. Consumers: `npx public-ai-sync check-import-cycles` or `release-pipeline import-cycles` |
| [check-complexity.sh](check-complexity.sh) | Lines, branches, test cases, folder rollups, hotspot scores. Consumers: `npx public-ai-sync check-complexity` or `release-pipeline complexity` |
| [check-coverage.sh](check-coverage.sh) | Target-file coverage before simplify/refactor; gap JSON + agent prompt. See [Coverage before simplify](tests.md#coverage-before-simplify) |
| [check-architecture.sh](check-architecture.sh) | Layered feature-group graph (imports + markdown links). Consumers: `npx public-ai-sync check-architecture` or `release-pipeline architecture` |
| [check-stability.sh](check-stability.sh) | Stable Dependencies Principle (Ca/Ce/I). Consumers: `npx public-ai-sync check-stability` or `release-pipeline stability` |
| [check-release-age.sh](check-release-age.sh) | Lockfile package publish age vs a minimum day count. Sync ships `shared/`. Consumers: `npx public-ai-sync check-release-age` or `release-pipeline release-age` |
| [check-npm-audit.sh](check-npm-audit.sh) | `npm audit` severity floor. Sync ships `shared/`. Consumers: `npx public-ai-sync check-npm-audit` or `release-pipeline npm-audit` |
| [check-run-modes.sh](check-run-modes.sh) | App repos ship `run/` engine, presets, actions, and a human-first README boot section ([run-modes](run-modes.md)). Libraries and CLIs exempt |
| [check-design-tokens.sh](check-design-tokens.sh) | App repos: raw hex/rgb/hsl only inside design-system paths; inline styles allowed when values use tokens ([ui](../development/shared/ui/ui.md), [ui-craft](../development/shared/ui-craft/ui-craft.md)). Libraries and CLIs exempt |

### Import cycles

Flags: `--root` (repeatable), `--include`, `--exclude`, `--ext` (comma-separated or repeatable), `--config`, `--json`. Config file (default `.ai/import-cycles.json` when present): `roots`, `include`, `exclude`, `extensions`, `languages` (string arrays). CLI overrides the same keys. Defaults: languages `js`, `kotlin`, `java`, `python`, `csharp`; extensions from those adapters; include from that list; exclude `node_modules`, `.git`, `dist`, `build`, `coverage`, `.public-ai`. Auto-detect by file extension. Unknown keys fail.

Graph: [code-graph.mjs](code-graph.mjs). Edges count only files inside the scan. External packages ignored.

JS/TS: resolves only `./` and `../` (exact, then each `<ext>`, then `index<ext>`). Bare and package specifiers ignored. Unresolved relative paths warn.

Kotlin/Java: `package` and `import` (wildcard, alias, Java static). Index of top-level declarations. Same-package simple-name match is an approximation. Gradle `src/main` and `src/test` roots work.

Python: relative and absolute module imports. C#: `using` via namespace declarations, same-namespace names.

Skipped: nested JVM types, generated sources, Python namespace packages, C# project files and global usings outside the scan.

Exit: 0 none, 1 cycles, 2 usage.

Scanner limits: not a full parser; skips line and block comments and string or template interiors where feasible; misses concatenated paths, non-literal `import()`, and `import.meta.resolve`.

This pack's self-check config: [import-cycles.json](import-cycles.json) (scoped roots; excludes fixtures). A cycle under `life/morning-brief/` stays outside that scope.

### Coverage before simplify

`check-coverage.sh <paths...>`. Gate before simplify/refactor ([tests.md](tests.md#coverage-before-simplify)). JS/TS/MJS: `node --test --experimental-test-coverage` on colocated tests; reports line and branch %. Shell and other languages: colocated tests must exist and exercise the file. Default threshold 80 (`--threshold`, `--lines`, `--branches`, `.ai/coverage.json`). `--json` emits targets, uncovered lines/branches, test files, runner convention, and a telegraphic prompt for any agent. Exit 0 pass, 1 below threshold, 2 usage. No AI CLI inside the script.

### Complexity hotspots

Flags: `--root`, `--include`, `--exclude`, `--config`, `--depth` (default 3), `--top` (default 15), `--churn` (default 200), `--strict`, `--json`. Config (default `.ai/complexity.json` when present): same list keys plus `thresholds`, `depth`, `top`, `churn`. Unknown keys fail. Before cutting a hotspot file: [Coverage before simplify](tests.md#coverage-before-simplify).

File metrics: non-blank lines, bytes, branch tokens, optional JS/TS/sh function max branches, test-file flag, test-case counts. Folder rollups: files, source lines, test lines, branches, test cases, tests per 100 branches, largest file, max-branch file.

Hotspot score: `(branches/max) * (lines/max) * test_factor * churn_factor`. `test_factor` rises when tests per 100 branches sit below threshold. Optional git churn multiplies when history is available.

Threshold defaults: file lines 300 (between [clean-code](clean-code.md) file warn 200 / hard 400), file branches 40, function branches 10, folder files 25, folder source lines 1500, tests per 100 branches 20. Advisory exit 0; `--strict` exits 1 on any exceeded threshold; usage exits 2.

Branch scanner limits: not a full parser; skips comments and string interiors where feasible; shell case arms via `;;`; function branch max is JS/TS/sh only.

This pack's config: [complexity.json](complexity.json) (excludes fixtures and setup-repo assets).

### Architecture checker

Principle: extract reusable parts; when parts travel together, promote them to a shared feature-group; keep layers acyclic; loose shared sprawl hides problem areas. Extraction floors stay in [clean-code.md](clean-code.md) and [easy-to-change.md](easy-to-change.md) / [business-capability-structure.md](business-capability-structure.md) (UI blocks and business facts at 2nd occurrence, other code at 3rd).

Usage: `shared/check-architecture.sh [--config FILE] [--json] [--strict] [--advisory]`. Consumer default config `.ai/architecture.json`; this pack uses [architecture.json](architecture.json) (`advisory: true` until findings are cleared). Edge kinds `import` and `link` toggle under `edges`. Import edges use [code-graph.mjs](code-graph.mjs). Config may set `languages` and `extensions`. Reports group cycles, upward deps, single-user parts, co-used clusters, loose sprawl, unused units.

### Stability

Count afferent (Ca) and efferent (Ce) unit deps; `I = Ce/(Ca+Ce)` (0 stable, 1 unstable). Dependencies should point toward lower I; stable units must not depend on less-stable ones. Units: `file`, `folder` (`--depth`, default 2), or `group` (from [architecture.json](architecture.json) / `.ai/architecture.json` `groups[].paths`). Feature-group layering: [check-architecture.sh](check-architecture.sh). Optional `--links` adds relative Markdown edges. Import edges use [code-graph.mjs](code-graph.mjs). Config: [stability.json](stability.json) / `.ai/stability.json` (`unit`, `depth`, `margin`, `hub_ca`, `hub_ce`, `include`, `exclude`, `roots`, `languages`, `extensions`). Exit: 0 ok/warnings, 1 unit cycles (always) or violations with `--strict`, 2 usage. Abstractness (A) is out of scope; a future extension may add it.

### Supply chain

Shared config (default `.ai/supply-chain.json` when present): `lockfiles`, `min_release_age_days`, `registry`, `audit_dirs`, `audit_level`, `first_party`. CLI overrides the same keys except `first_party`. Unknown keys fail. No third-party ignore lists.

`check-release-age`: `--lockfile` (repeatable; default `package-lock.json`), `--days` (default 3), `--registry` (default `https://registry.npmjs.org`), `--base`, `--config`, `--json`. Parses npm lockfiles v1–v3; skips root, `link:`, `file:`, and `workspace:` entries. First-party packages skip the age gate: default `public-ai-sync`, plus config `first_party` exact names and scopes (`@org/*`). Third-party packages still fail closed under the minimum age. No lockfile present → one skip line and exit 0. Offline: one registry probe; unreachable + lockfile change vs `--base` / `GITHUB_BASE_REF` → `origin/<ref>` / `HEAD~1` fails closed; unreachable + unchanged prints one skip line and exits 0. Exit: 0 pass or skip, 1 violation or error, 2 usage.

`check-npm-audit`: `--dir` (repeatable; default `.`), `--level` `low|moderate|high|critical` (default `high`), `--config`, `--json`. Runs `npm audit --json` per dir. Offline registry errors print one skip line and exit 0. Exit: 0 clean or skip, 1 at or above threshold, 2 usage.

This pack has no npm lockfiles under `packages/`; self-runs of these checks are skipped here. Copy-paste CI steps: [release-pipeline/ci/supply-chain-steps.yml](release-pipeline/ci/supply-chain-steps.yml) into a GitHub or Forgejo checks workflow after `npm ci`.
