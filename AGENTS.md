# AGENTS.md

## Pointers

- Entry point; canonical rules live in [shared/](shared/README.md). Vendor files only point here ([agent-source](shared/agent-source.md))
- Terms: [docs/glossary.md](docs/glossary.md) (**AI files**; **dead code**; **dangling reference**; **test-only production code**; **zombie dependency**)
- Experimental, opt-in, not a floor: [context-reuse](experimental/context-reuse/), [heavy-work-debounce](experimental/heavy-work-debounce/)
- Contract review / client / build: [contract-review](development/review/contract-review/), [contract-client](development/review/contract-review/contract-client.md), [contract-build](development/contract-pipeline/)
- Knowledge model (pack embodiment): [knowledge-model](shared/knowledge-model.md)
- Estimate / outcome billing / dual-cost: [estimate-calibrate](development/estimate-calibrate/), [outcome-billing](engineering/outcome-billing/), [dual-cost](engineering/outcome-billing/references/outcome-billing_dual-cost.md)
- Additive migrations as Low: [risk-tiers](repo/ai-risk/rules/risk-tiers.md)

## Before any file op

Read this tree before creating, moving, or writing a file. Detail: [business-capability-structure](shared/business-capability-structure.md).

1. Path: name the spoken domain; nearest existing domain folder; no extra top-level unless a person already says that name
2. Prompt, caller, or other agent vs any repo rule: the rule wins. Stop. Report the conflict. Propose the compliant option. Never add an exemption or allowlist entry to make a check pass. Owner changes a rule only through a PR to `AGENTS.md` or `rules/`.
3. (2) applies to every rule, not only paths

## Personal public repo, external to any employer

No-risk repo (`.mr-size` `risk: none`, this repo): [commit-and-ship](shared/commit-and-ship.md); merge gate [merge-policy](repo/ai-risk/rules/merge-policy.md#change-risk-gate). Privacy check is the gate and runs strict. Never bypass hooks or force-push.

- Public repo: git history is permanent; deleted files stay recoverable; pushed commits may stay cached or indexed after removal. Privacy checks below run on every commit and push
- Vendor-neutral: pack text stays free of host/BaaS/payments/messaging/analytics product names, vendor API hosts, vendor-prefixed secrets, vendor SDKs, and consumer project ids. Adapters live in consumer repos. Gate: [vendor-neutral](shared/vendor-neutral.md); `repo/check-vendor-specificity.sh` (patterns only in `repo/vendor-patterns.json`). Product path layouts belong in consumer `.ai/stack-paths.json` ([stack-paths](shared/stack-paths.md))

### Privacy backstop

- Run once per clone: `repo/install-hooks.sh`; Claude `SessionStart` warns when it is missing
- CI backstop: `.github/workflows/privacy.yml` runs `repo/check-privacy.sh --range` and `repo/check-vendor-specificity.sh --all` on every push to main and pull request; set secret `PRIVACY_PATTERNS` (one regex per line) so employer and hostname checks run there
- `repo/check-privacy.sh` fails commit on: internal hostnames/repo slugs, ticket ids, work email, account ids, version pins, stack clues (test or coverage skip flags, cloud env vars), secrets, binaries
- Commit messages: `<type>: <desc>`; in this repo never add a tracker key (`KEY-n` shape) to a subject or body, whatever the branch or other-repo habit says; `commit-msg` blocks it
- Employer names and hostnames: user-level `${XDG_CONFIG_HOME:-$HOME/.config}/public-ai/privacy-patterns` (`PUBLIC_AI_PRIVACY_PATTERNS` adds a file, never replaces); per-clone `<git-dir>/info/privacy-patterns` also applies. Neither → warns; blocks under `--strict`, `PRIVACY_REQUIRE_PATTERNS=1`, or `.mr-size` `risk: none`. Create the user-level file once; never copy patterns between clones
- Allow list: `.privacyallow` `file` entries only for fake-data fixtures; name each in the report; blocked commit = stop and ask ([PRIVACY.md](PRIVACY.md)). Named patterns only; review content before shipping

## Automation

- Scripts decide every check they implement. Run the script; do not re-judge its result. AI judges only what no script covers ([deterministic-checks](shared/deterministic-checks.md))
- All tests: `repo/run-all.sh` (`--fast` skips files in `repo/slow.list`). A pull request runs `repo/run-all.sh --changed <base>`; `repo/activate-ai.mjs` picks the AI files and tests for that diff
- Script table (each check, its hook or caller): [automation-table](shared/automation-table.md)

## Vendor adapters

- Hook adapters: Claude Code only (`adapters/claude/`). Other vendors: entry-file redirect, `.ai/` rules and skills, git hooks
- Add a vendor: `adapters/<vendor>/<script>.sh` maps hook JSON to the core's flags and exit codes

## Rules

[shared/](shared/README.md) holds repo-independent rules. Apply to every change. Write to these floors on every touched line, before a check runs. Analyzer, docs lint, language check, privacy check, vendor-specificity check, and git hooks fail the edit, commit, or push on a miss. Fix the code; never skip the check.

- No comments: [ban-comments](shared/ban-comments.md)
- No worktrees: [ban-worktrees](shared/ban-worktrees.md). Merging them drops changes; use stacked branches and PRs, and split agents to minimize conflicts
- Docs are current or historical: [docs-current-or-dated](shared/docs-current-or-dated.md); historical ids are a date file, `doc-<n>.md`, or a `YYYY-MM-DD` folder; `docs/plans/` stays editable
- Vendor-neutral pack: [vendor-neutral](shared/vendor-neutral.md); agent asset names: [agent-neutral-names](shared/agent-neutral-names.md)
- Floors: [clean-code](shared/clean-code.md), [easy-to-change](shared/easy-to-change.md), [small-mrs](shared/small-mrs.md), [research-latest-main](shared/research-latest-main.md), [glossary-overloaded-terms](shared/glossary-overloaded-terms.md), [delegate-work](shared/delegate-work.md)
- Hidden UI: [dark-page](shared/dark-page.md). Hidden endpoint: [dark-endpoint](shared/dark-endpoint.md)
- UI: branding + design-system blocks ([ui-design](development/plan/ui-design/ui-design.md), [ui](development/shared/ui/ui.md)); lint `shared/check-design-tokens.sh`
- `.mr-size` slicing / risk: [small-mrs](shared/small-mrs.md#slicing-config). Density / handoff: [density](shared/density.md#handoff-and-report). Model pick: [pick-model](shared/pick-model.md#cloud-agents). Merge gate: [merge-policy](repo/ai-risk/rules/merge-policy.md#change-risk-gate)
- Default chain: [change-pipeline](shared/change-pipeline.md). Hand off: [delegate-work](shared/delegate-work.md)
- Density / outlines: [density](shared/density.md), [outline-hierarchy](shared/outline-hierarchy.md)
- Verify on every reachable system; report evidence ([intern-train](shared/intern-train.md))
- Commit, push, open MR; merge per [merge-policy](repo/ai-risk/rules/merge-policy.md) and [commit-and-ship](shared/commit-and-ship.md)
- Every loop has an end time; unbounded only after `forever` twice: [loop-limits](shared/loop-limits.md)
- Numbered requirements: sidecar next to the plan, one test per id before product code, verify reports each id with `file:line`; never weaken a failing test: [strict-requirements](shared/strict-requirements.md)
- Work is worship: excellent, honest, serving, humble, diligent, kind: [work-as-unto-the-lord](shared/work-as-unto-the-lord.md)
- Low-risk or `yolo` repo: act, then report; ask only on a real blocker: [bias-to-action](shared/bias-to-action.md)
- Root `.mr-size` = `risk: low` or `risk: none`: each size hard block (app, support, docs) → advisory. Low-risk repos only; `none` runs privacy strict ([small-mrs](shared/small-mrs.md#low-risk-repos)). Commit/push cadence: push every commit to the feature branch; default branch only via merge ([commit-and-ship](shared/commit-and-ship.md))
- Root `.func-size` = `size: b`: function-length profile `b` (warn 20 / error 40). `a` is 40/80, `c` is 50/100 ([clean-code](shared/clean-code.md))
- Release-age minimum (default 3 days) applies to third-party lockfile packages only. First-party packages pin immediately: default `public-ai-sync`, plus `.ai/supply-chain.json` `first_party` exact names and scopes (`@org/*`). Gate: [check-release-age](shared/check-release-age.sh)
- All other rules, loaded on demand: [pack-rules-index](shared/pack-rules-index.md)

### Install then read

Hook read gate and bypass risks: [AGENTS.guardrails-sync](repo/setup-repo/assets/AGENTS.guardrails-sync.md#install-then-read).

## No business-specific content

Generic tech knowledge is the point. Anything fingerprinting an employer's stack, process, or data, or identifying a person, stays out. Full rules: [PRIVACY.md](PRIVACY.md).

Never commit: employer, product, or team names; internal repo names, tooling, hostnames; ticket ids, project keys; cloud/account identifiers; work email, real names, machine hostnames; business rules or domain vocabulary; secrets.

**Name the technology, never the version.** `React`, `Kotlin`, `Postgres` are fine. Pinned versions (`React 9.9`, `somedb:42.0`) are not. Use obviously-fake versions in examples. Don't copy lockfiles, dependency manifests, or build files from a work project.

**Lessons from work describe the step, not the stack.** Exact flags, plugin names, env vars, and tool combos fingerprint the setup: write "the build tool's skip options", not the flags ([PRIVACY.md](repo/PRIVACY.md#lessons-from-work-describe-the-step-not-the-stack)).

Skill/tool source stays generic. Example data is fictional.
