# Skill catalog

Every skill in this pack, one class. Classes come from `repo/setup-repo/assets/skills-manifest.json`. `shared/check-skill-catalog.sh` fails when this file, the manifest, and `SKILL.md` names disagree.

Min tier is advisory: copied from each `SKILL.md` `min-tier` (`-` when absent); the check fails on a mismatch and nothing filters on it.

| Skill | Class | Min tier | Does |
| --- | --- | --- | --- |
| `ai-risk` | other | - | Risk tier and merge policy before a ship |
| `align` | core | - | Two-way context conversation before planning |
| `apir` | aliases | - | Align through review |
| `apirvw` | aliases | - | Align through watch |
| `apirvwdm` | core | - | Align through monitor. Default when a request already exists |
| `align-to-monitor` | aliases | - | Slash alias of apirvwdm |
| `apirw` | aliases | - | Align, plan, implement, review, watch |
| `audio-pipeline` | other | - | Local STT + diarization, scrub, policy gate, publish, specialist routing |
| `calendar-facts` | other | - | Calendar events that carry their own facts |
| `check-work` | other | - | A verification pass over a diff |
| `clean-code` | other | - | Scan one area for clean-code misses; scheduled or triggered agent automation rules |
| `code-review` | aliases | - | Alias for review-code-quality |
| `codebase-design` | design | - | Depth, seam, and interface |
| `context-reuse` | experimental | - | Opt-in session memory |
| `contract-build` | other | standard | One codebase builds the contract site, companion Letter PDFs, skins, and cross-references |
| `contract-clarify` | other | - | Record contract decisions and validate them |
| `contract-dissect` | other | - | Parse a request into atomic requirement ids |
| `contract-generate` | other | - | Build contract documents from variables and templates |
| `contract-implement` | other | - | Link each requirement to contract addresses |
| `contract-plan` | other | - | Map every requirement id into exactly one chunk |
| `contract-review` | other | standard | A 10-lens review of a fixed-fee packet, plus standing client and AI-disclosure obligations |
| `contract-verify` | other | - | Gate contract coverage: zero orphans, zero dangling references |
| `dead-code` | support | - | Audit unreachable code, unused symbols, dangling refs, test-only prod, unused deps |
| `deploy` | support | - | Watch a merged change reach PROD, read-only |
| `diagnosing-bugs` | design | - | A gated loop for a bug that will not stay reproduced |
| `discover` | other | - | Continuous discovery: outcome, opportunity tree, tests, one bet |
| `easy-to-change` | design | - | One reason to change, one place |
| `email-style` | other | - | Plain, scannable outbound email |
| `estimate-calibrate` | other | standard | Calibrate a quote from core overlap, anchors, and a low / mid / high band |
| `event-prep` | other | - | Work backward from an event start |
| `explain-code` | other | - | Animated HTML for a hard bug or path |
| `explain-steps` | other | standard | Illustrated step-by-step explainer PDF for a non-technical person |
| `feedback` | other | - | Peer-feedback review plus anonymous reply draft |
| `flow-diagram` | other | fast | Split a big diagram into small flow diagrams from a JSON spec |
| `forge` | support | - | Git and forge helpers used by plan, implement, review, watch, and verify |
| `heavy-work-debounce` | experimental | - | Opt-in heavy-work queue, quiet window, and go gate |
| `implement` | core | {orchestrator: standard, feature: fast, script: fast, before: fast, atdd: standard} | Build the plan and open the PR |
| `inbox-triage` | other | - | Triage flagged email, check sources, build a todo page |
| `insights-dash` | other | - | A growth dashboard at a path the user names |
| `intake` | experimental | - | Admit signals (tiers push → pull → parse → AI fallback) into `.ai/intake/signals.jsonl`; triage and create live in `request` |
| `intake-bugs` | experimental | - | Turn a bug form into an intake signal |
| `intake-ci` | experimental | - | Turn a failed check into an intake signal |
| `intake-clean-code` | experimental | - | Turn a clean-code finding into an intake signal |
| `intake-deps` | experimental | - | Turn an outdated package row into an intake signal |
| `intake-logs` | experimental | - | Turn a matching error log into an intake signal |
| `intake-perf` | experimental | - | Turn a metric past its line into an intake signal |
| `intake-repo-issues` | experimental | - | Turn a scheduled code-repo issue window into one digest signal per repo |
| `intake-vuln` | experimental | - | Turn an advisory row into an intake signal |
| `intern-train` | support | - | Train the AI like an intern in four steps |
| `ir` | aliases | - | Implement, then review |
| `irw` | aliases | - | Implement, review, then watch the PR |
| `learn` | other | - | Opportunity records from harvest and lookback into public AI file edits |
| `monitor` | support | - | Watch a deployed change for a set window |
| `monitor-database` | support | - | Post-deploy database signals as read-only checks, via the shared success predicate |
| `monitor-ui` | support | - | Post-deploy UI signals from logs and a live look at PROD screens, via the shared success predicate |
| `post-merge-monitor` | support | - | Reusable Actions deploy wait, smoke, and optional PROD health after merge |
| `morning-brief` | other | - | A printable daily sheet from to-dos, weather, and calendar |
| `outline-output` | other | - | Dense outline form for agent output |
| `outcome-assemble` | other | fast | Write `fixed_bill_usd` and the two cost lines into the contract. The only cost assembly |
| `outcome-deliver` | other | standard | Post-contract delivery through rapirvwdm. No re-estimate and no price assembly |
| `outcome-discover` | other | standard | Discovery AIs for a priced engagement. Domains and gap labels. No price |
| `outcome-estimate` | other | standard | Aggregate grades and calibrated hours into `fixed_bill_usd` (`estimated`) |
| `outcome-form` | other | standard | Form the contract from the assembled price through the contract pipeline |
| `outcome-gate` | other | fast | Open `request` only after the contract is formed and the bill is agreed |
| `outcome-grade` | other | fast | Deterministic per-domain gap grades from a fixed rubric |
| `outcome-invoice` | other | standard | Invoice the agreed bill as AI infrastructure and human judgment, kept apart |
| `outcome-packet` | other | standard | Review the formed packet before the delivery gate |
| `outcome-settle` | other | standard | Match estimated, agreed, and receipted amounts without reopening the estimate |
| `payments` | other | - | Estimated, agreed, and receipted amounts |
| `pi` | aliases | - | Plan, then implement |
| `pir` | aliases | - | Plan, implement, review |
| `pirvw` | aliases | - | Plan, implement, review, verify, watch |
| `pirvwdm` | aliases | - | Plan through monitor. A named shorter chain |
| `pirw` | core | - | Plan, implement, review, watch |
| `plan` | aliases | - | write-plan |
| `plan-implement-review` | support | - | Intended flow: plan, implement, review |
| `presentation` | other | - | Polished HTML decks: problem, proof, solution |
| `process-recording` | other | - | Transcribe a recording and extract actions |
| `propose` | other | standard | Weigh options for a human choice; one recommendation, never decides |
| `rapir` | aliases | - | Request, then align, plan, implement, review |
| `rapirvw` | aliases | - | Request, then align, through watch |
| `rapirvwdm` | aliases | - | Request, then align, through monitor. Default when no request exists |
| `rapirw` | aliases | - | Request, then align, plan, implement, review, watch |
| `rapirwdm` | aliases | - | Request, then align, plan, implement, review, watch, deploy, monitor |
| `request` | support | - | Triage sources and signals, one yes, then one request before align |
| `review` | core | - | Read-only multi-stage review of a branch |
| `review-code-quality` | support | - | Clean-code floor and docs rules |
| `review-concurrency` | support | - | Races, retries, caches, unbounded work |
| `review-data` | support | - | Schema, migrations, queries |
| `review-dependencies` | support | - | Added or bumped packages |
| `review-infra` | support | - | CI, containers, IaC, env, flags |
| `review-logic` | support | - | Main-path logic against acceptance criteria |
| `review-non-happy-logic` | support | - | Errors, boundaries, timeouts, external failure |
| `review-plan` | support | - | Scope against the plan |
| `review-proof` | support | - | The PR description proves the change |
| `review-security` | support | - | Auth, injection, secrets, crypto |
| `review-tests` | support | - | Coverage and quality of tests |
| `review-ui` | support | - | Design fidelity, accessibility, states, and config-selected UI critics |
| `rw` | aliases | - | Review, then watch the PR |
| `scout` | other | - | Parallel search, then one answer |
| `setup-repo` | other | - | Bootstrap guardrails shaped to the repo |
| `speed-up` | support | - | Measure, classify, fix the long pole, lock the gain |
| `success` | support | - | Whether a UI or database change succeeded |
| `start-here` | design | - | Route a task to one skill |
| `tdd` | design | - | Failing test first, at a named seam |
| `ui` | support | - | A screen with one job |
| `ui-design` | support | - | Design system, prototypes, and fidelity before a build |
| `ui-craft` | support | - | How a screen looks and moves |
| `ui-config` | support | - | Per-app UI config and pre-ship quality gate |
| `ui-interaction` | support | - | How a person moves through a screen |
| `ui-lovability` | support | - | Umbrella for composable lovability critics |
| `update-dependencies` | other | - | Bump outdated packages on a cadence; scheduled or triggered agent automation rules |
| `verify` | aliases | - | Prove the change on the pull request |
| `verify-change` | support | - | Proof in the PR body |
| `verify-database` | support | - | PR proof for a database change, via the shared success predicate |
| `verify-ui` | support | - | PR proof for a UI change plus a UI issue pass on rendered screens, via the shared success predicate |
| `vw` | aliases | - | Verify, then watch the PR |
| `watch` | core | - | Watch a PR before merge until the pipeline is green |
| `watch-mr-pipeline` | aliases | - | Alias for watch in scheduled mode |
| `weekend-list` | other | - | A printable weekend checklist |
| `work-telemetry` | other | - | Capture and roll up dual-cost work actuals from JSONL events |
| `write-plan` | core | - | Write the plan, then open the PR |

## Stations by zone

Chain names spell the stages. Pull is the first step of `write-plan`, not a station. Request sits before align; it is not a wheel station.

| Zone | Stations | Ends at |
| --- | --- | --- | --- |
| Upstream | [discover](development/plan/discover/SKILL.md) · [intake](development/intake/SKILL.md) (signals) · [request](development/request/SKILL.md) (triage + create) · [align](development/plan/align/SKILL.md) | A request in hand: the commitment point |
| Kanban | [write-plan](development/plan/write-plan/SKILL.md) · [implement](development/build/implement/SKILL.md) · [review](development/review/review/SKILL.md) · [verify-change](development/build/verify-change/SKILL.md) · [watch](development/ship/watch/SKILL.md) · [deploy](development/ship/deploy/SKILL.md) | PROD, under the board's WIP limit |
| Bridge | [monitor](development/ship/monitor/SKILL.md), column Validating | Results back to the `discover` outcome and to `intake` |

## Bundles

A bundle cuts across domains and classes; its members keep their own class. Members live in the manifest `bundles` key; `check-skill-catalog.sh` fails on a name with no skill or rule file. Install: `bootstrap.sh <repo> --skills <bundle>` ([setup-repo](repo/setup-repo/README.md)).

### Personal assistant (`assistant`)

| Kind | Members |
| --- | --- |
| Skills, writing | [email-style](writing/email-style/SKILL.md) · [feedback](writing/feedback/SKILL.md) · [outline-output](writing/outline-output/SKILL.md) · [presentation](writing/presentation/SKILL.md) · [process-recording](writing/process-recording/SKILL.md) |
| Skills, understand | [explain-steps](understand/explain-steps/SKILL.md) |
| Skills, life | [audio-pipeline](life/audio-pipeline/SKILL.md) · [calendar-facts](life/calendar-facts/SKILL.md) · [event-prep](life/event-prep/SKILL.md) · [payments](life/payments/SKILL.md) · [weekend-list](life/weekend-list/SKILL.md) · [inbox-triage](life/inbox-triage/SKILL.md) · [morning-brief](life/morning-brief/SKILL.md) |
| Rules (installed by the `rules` feature) | [teaching-mode](../rules/conversation/teaching-mode.md) · [external-system-writes](../rules/conversation/external-system-writes.md) · [density](../rules/density.md) · [outline-hierarchy](../rules/outline-hierarchy.md) · [frustration-fix-agent](../rules/frustration-fix-agent.md) |
| Hooks | None |
