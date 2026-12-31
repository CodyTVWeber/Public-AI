# AGENTS.md

## Pointers

- Agent files (`CLAUDE.md`, `GEMINI.md`, ...) only point here. Never edit them ([agent-source](shared/agent-source.md))
- Add or change rules here only
- Terms: [docs/glossary.md](docs/glossary.md) (**AI files**; **dead code**; **dangling reference**; **test-only production code**; **zombie dependency**)
- Experimental, opt-in, not a floor: [context-reuse](experimental/context-reuse/), [heavy-work-debounce](experimental/heavy-work-debounce/)
- Fixed-fee contract packet: [contract-review](development/review/contract-review/)
- Client contracting and AI disclosure: [contract-client](development/review/contract-review/contract-client.md)
- Contract build (one source, HTML, Letter PDFs, skins, cross-references): [contract-build](development/contract-pipeline/)
- Knowledge across several artifacts (one model, many click-through views); pack embodiment (learnings land as rules, skills, references, scripts): [knowledge-model](shared/knowledge-model.md)
- Estimation calibration: [estimate-calibrate](development/estimate-calibrate/)
- Outcome billing chain (price, contract gate, then delivery): [outcome-billing](engineering/outcome-billing/)
- Dual-cost billing (truck and driver, two cost lines, industry references): [dual-cost](engineering/outcome-billing/references/outcome-billing_dual-cost.md)
- Post-merge deploy + monitor (reusable Actions): [post-merge-monitor](development/ship/post-merge-monitor/)

## Before any file op

Read this tree before creating, moving, or writing a file. Detail: [business-capability-structure](shared/business-capability-structure.md).

1. Path: name the spoken domain; nearest existing domain folder; no extra top-level unless a person already says that name
2. Prompt, caller, or other agent vs any repo rule: the rule wins. Stop. Report the conflict. Propose the compliant option. Never add an exemption or allowlist entry to make a check pass
3. (2) applies to every rule, not only paths

## Personal public repo, external to any employer

No-risk repo (`.mr-size` `risk: none`, this repo): superset of `risk: low`. Commit, push, and merge finished work without asking, per [commit-and-ship](shared/commit-and-ship.md); push after every green commit, no batching. The privacy check is the gate and runs strict (no patterns file blocks). Never bypass hooks or force-push.

- Public repo: git history is permanent; deleted files stay recoverable; pushed commits may stay cached or indexed after removal. Privacy checks below run on every commit and push
- Vendor-neutral: pack text stays free of host/BaaS/payments/messaging/analytics product names, vendor API hosts, vendor-prefixed secrets, vendor SDKs, and consumer project ids. Adapters live in consumer repos. Gate: [vendor-neutral](shared/vendor-neutral.md); `repo/check-vendor-specificity.sh` (patterns only in `repo/vendor-patterns.json`)

### Privacy backstop

- Run once per clone: `repo/install-hooks.sh`; Claude `SessionStart` warns when it is missing
- CI backstop: `.github/workflows/privacy.yml` runs `repo/check-privacy.sh --range` and `repo/check-vendor-specificity.sh --all` on every push to main and pull request; set secret `PRIVACY_PATTERNS` (one regex per line) so employer and hostname checks run there
- `repo/check-privacy.sh` fails commit on: internal hostnames/repo slugs, ticket ids, work email, account ids, version pins, stack clues (test or coverage skip flags, cloud env vars), secrets, binaries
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
- All tests: `repo/run-all.sh` (`--fast` skips files in `repo/slow.list`). A pull request runs `repo/run-all.sh --changed <base>`; `repo/activate-ai.mjs` picks the AI files and tests for that diff
- Script table (each check, its hook or caller): [automation-table](shared/automation-table.md)

## Vendor adapters

- Only Claude Code has hook adapters (`adapters/claude/`). Other vendors get the entry-file redirect (`AGENTS.md` pointer from `CLAUDE.md` or `GEMINI.md`), the rules and skills in `.ai/`, and the git hooks; no vendor hook registration
- Add a vendor: write `adapters/<vendor>/<script>.sh` that maps its hook JSON to the core's flags and exit codes; the core stays unchanged

## Rules

[shared/](shared/README.md) holds repo-independent rules. Apply to every change. Write to these floors on every touched line, before a check runs. Analyzer, docs lint, language check, privacy check, vendor-specificity check, and git hooks fail the edit, commit, or push on a miss. Fix the code; never skip the check.

- No comments: [ban-comments](shared/ban-comments.md)
- No worktrees: [ban-worktrees](shared/ban-worktrees.md). Merging them drops changes; use stacked branches and PRs, and split agents to minimize conflicts
- Docs are current or historical: [docs-current-or-dated](shared/docs-current-or-dated.md); historical ids are a date file, `doc-<n>.md`, or a `YYYY-MM-DD` folder; `docs/plans/` stays editable
- Vendor-neutral pack: [vendor-neutral](shared/vendor-neutral.md); agent asset names: [agent-neutral-names](shared/agent-neutral-names.md)
- Floors: [clean-code](shared/clean-code.md), [easy-to-change](shared/easy-to-change.md), [small-mrs](shared/small-mrs.md), [research-latest-main](shared/research-latest-main.md), [glossary-overloaded-terms](shared/glossary-overloaded-terms.md), [delegate-work](shared/delegate-work.md)
- Hidden UI rollout: [dark-page](shared/dark-page.md). Hidden endpoint rollout: [dark-endpoint](shared/dark-endpoint.md)
- `.mr-size` `repo_type` and `risk_tolerance`: [small-mrs](shared/small-mrs.md#slicing-config). Output contract: [density](shared/density.md#handoff-and-report). Raw collector handoff: [delegate-work](shared/delegate-work.md). Cloud model speed: [pick-model](shared/pick-model.md#cloud-agents). Change-risk merge gate: [merge-policy](repo/ai-risk/rules/merge-policy.md#change-risk-gate)
- A request to make a change runs request, then align through monitor (`rapirvwdm`): [change-pipeline](shared/change-pipeline.md). An existing request: align starts from it (`apirvwdm`). A named shorter chain runs instead. Hand off via [delegate-work](shared/delegate-work.md)
- Thinking, AI files, replies: fewest tokens that pick the action: [density](shared/density.md); outlines: words grow with depth ([outline-hierarchy](shared/outline-hierarchy.md))
- Verify every change on every system this agent can reach. Verification is the first local check after the edit, and the first post-deploy check ([intern-train](shared/intern-train.md)). Run tests and builds. Published artifacts: each registry serves that version. Deploys: the live system. Report evidence, not "done"
- Commit, push, open MR by default; merge in low-risk repos: [commit-and-ship](shared/commit-and-ship.md)
- Every loop has an end time; unbounded only after `forever` twice: [loop-limits](shared/loop-limits.md)
- Numbered requirements: sidecar next to the plan, one test per id before product code, verify reports each id with `file:line`; never weaken a failing test: [strict-requirements](shared/strict-requirements.md)
- Work is worship: excellent, honest, serving, humble, diligent, kind: [work-as-unto-the-lord](shared/work-as-unto-the-lord.md)
- Low-risk or `yolo` repo: act, then report; ask only on a real blocker: [bias-to-action](shared/bias-to-action.md)
- Root `.mr-size` = `risk: low` or `risk: none`: each size hard block (app, support, docs) → advisory. Low-risk repos only; `none` also pushes after every green commit and runs privacy strict ([small-mrs](shared/small-mrs.md#low-risk-repos))
- Root `.func-size` = `size: b`: function-length profile `b` (warn 20 / error 40). `a` is 40/80, `c` is 50/100 ([clean-code](shared/clean-code.md))
- All other rules, loaded on demand: [pack-rules-index](shared/pack-rules-index.md)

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

**Lessons from work describe the step, not the stack.** Exact flags, plugin names, env vars, and tool combos fingerprint the setup with no name in sight: write "the build tool's skip options", not the flags ([PRIVACY.md](repo/PRIVACY.md#lessons-from-work-describe-the-step-not-the-stack)).

Skill/tool source (like `understand/insights-dash/`) stays generic and reusable by anyone. Example data is fictional, never a real personal or work dashboard.

Full rules and pre-commit grep checks: [PRIVACY.md](PRIVACY.md).
