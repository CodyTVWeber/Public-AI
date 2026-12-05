# Public AI

You bring an idea. The flywheel turns it, and the result comes back around.

## Mission

This work is done to honor and glorify God: "Whatever you do, work heartily, as for the Lord and not for men" ([Colossians 3:23](https://www.biblegateway.com/passage/?search=Colossians+3%3A23&version=ESV)); "whether you eat or drink, or whatever you do, do all to the glory of God" ([1 Corinthians 10:31](https://www.biblegateway.com/passage/?search=1+Corinthians+10%3A31&version=ESV)).

God loves you. Jesus died for our sins and rose again, and whoever trusts in Him has eternal life. Come know Jesus: [John 3:16-17](https://www.biblegateway.com/passage/?search=John+3%3A16-17&version=ESV).

## Start here

> [!TIP]
> Say **`/apirvwdm`** and the idea.
>
> The letters spell one full turn: Align, Plan, Implement, Review, Verify, Watch, Deploy, Monitor. The result feeds the next turn. `/apirvw` stops at Watch.

Unsure which skill? **[`/start-here`](start-here/SKILL.md)** 🧭 is the explainer for how to interact with this repo.

## The flywheel

Each stage is a skill. A script passes or fails the check. The agent judges only what a script cannot. One turn is Align, Plan, Implement, Review, Verify, Watch, Deploy, Monitor. An idea comes in. The stages make the change. Results come out. Those results are the next input.

<p align="center">
  <img src="the-line.svg" alt="Flywheel of eight skills in three zones: Upstream (discover, intake, Align, ticket), Kanban (Plan, Implement, Review, Verify, Watch, Deploy under a WIP limit), and Bridge (Monitor). Results return as the next input. A failing check returns to Implement. Stages do not skip." width="100%" />
</p>

A failing check returns to Implement. Review is read-only. Verify puts proof on the pull request. Watch never merges. Monitor is read-only after deploy, and that reading is the next input.

Stage manuals and every other name: [CATALOG.md](CATALOG.md).

## On a machine

| Goal | Do |
| --- | --- |
| Rules on your own machine | [AI-setup](AI-setup/README.md) |
| This turn in another npm repo | `npm i -D public-ai-sync`, then [wire the consumer](packages/public-ai-sync/README.md#wire-a-consumer) |
| Download with Bash | `PUBLIC_AI_DIR=<this checkout> packages/public-ai-sync/bin/install-public-ai.sh <consumer>` |
| Download with Python | `PUBLIC_AI_DIR=<this checkout> pip install -e packages/public-ai-python`, then `public-ai-install <consumer>` |
| Download with Composer | `PUBLIC_AI_DIR=<this checkout> packages/public-ai-composer/bin/public-ai-install <consumer>` |
| Download with Maven | `PUBLIC_AI_DIR=<this checkout> mvn -f packages/public-ai-maven/pom.xml exec:exec -DpublicAiConsumerDir=<consumer>` |
| Download with Gradle | Resolve the Maven package from a local repo, then run the Bash launcher with `PUBLIC_AI_DIR=<this checkout>` |
| Download with Go | `PUBLIC_AI_DIR=<this checkout> go run -C packages/public-ai-go . <consumer>` |
| Download with Cargo | `PUBLIC_AI_DIR=<this checkout> cargo run --manifest-path packages/public-ai-cargo/Cargo.toml -- <consumer>` |
| Download with RubyGems | `PUBLIC_AI_DIR=<this checkout>` then in `packages/public-ai-gem` run `gem build public-ai-install.gemspec` and `gem install --local` on the `.gem` that build writes, then `public-ai-install <consumer>` |
| Download with .NET | `PUBLIC_AI_DIR=<this checkout> dotnet msbuild packages/public-ai-dotnet/PublicAiInstall.csproj -t:InstallPublicAi -p:PublicAiConsumerDir=<consumer>` |
| Tracked copies / local profile / no npm | `repo/setup-repo/scripts/detect-repo.sh <repo>`, then `bootstrap.sh <repo>` |

Operator manual: [AGENTS.md](AGENTS.md). Rules: [rules/](shared/README.md). Glossary: [docs/glossary.md](docs/glossary.md). Registry publish: [docs/registry-publish.md](docs/registry-publish.md).

## Skills

Grouped by domain ([skills-tree](shared/skills-tree.md), parent [business-capability-structure](shared/business-capability-structure.md)). Class per skill: [CATALOG.md](CATALOG.md).

| Group | Does |
|---|---|
| [development](development/README.md) | One turn of the flywheel: plan, build, review, ship, shared, chains |
| [engineering](engineering/README.md) | Design and debugging method |
| [experimental](experimental/README.md) | In development; install by hand |
| [life](life/README.md) | Personal planning and household tasks |
| [repo](repo/README.md) | Repo guardrails and risk policy |
| [understand](understand/README.md) | Explain, search, and track what exists |
| [writing](writing/README.md) | Outbound text and recorded speech |
| [start-here](start-here/SKILL.md) | Route a task to one skill |

## How to use the skills

Type the example, or say it in plain words. Each skill ends with the artifact named in the last column. Full list: [CATALOG.md](CATALOG.md).

### The whole line

Letter strings run a range of stations in order; the stations below run inside it.

| Skill and when | Example | How it runs | You end with |
| --- | --- | --- | --- |
| `/apirvwdm`: the idea should ride the whole line | `/apirvwdm add CSV export to the reports page window=1h cadence=10m` | You give the idea. The AI runs Align through Watch in order; a failed check is a fix round back to Implement. Watch may start during Verify. Deploy starts once the PR is merged and ends with proof of PROD; Monitor starts from that proof, else one line names what is missing; resume with `phases=deploy,monitor` | Plan path, PR URL, verdict, pipeline state, unresolved threads, deploy proof, monitor verdict. Watch never merges |
| [`start-here`](start-here/SKILL.md): unsure which skill | `/start-here fix a flaky checkout test` | You describe the task. The AI routes it | One named skill to run |

### The line, one station at a time

Three zones. Upstream ends at `ticket`, the commitment point. Kanban pulls the top Ready card under the board's WIP limit. Bridge measures the result and feeds it back upstream.

#### Upstream

| Skill and when | Example | How it runs | You end with |
| --- | --- | --- | --- |
| [`discover`](development/plan/discover/SKILL.md): the outcome is fuzzy, or what to build is open | `/discover quick more people finish checkout` | Full: outcome, opportunity tree, at least 3 solutions, assumption tests. Quick: a recording, two-way voice, or typed; one question at a time. Ends at a read-back and your yes | `docs/align/<topic>/bet.md` with one bet and draft cards; never committed |
| [`intake`](development/intake/SKILL.md): notes, complaints, a bug, or a `monitor` report should become cards | `/intake triage docs/monitor/2026-12-01-checkout.md` | The AI drafts cards, dedupes them against the board, classifies, ranks, and reads them back; you say yes | `triage.md` with ranked cards, then one ticket per yes card |
| [`align`](development/plan/align/SKILL.md): work is vague or large | `/align add CSV export to the reports page` | The AI restates the work and asks up to 4 questions, then stops. You answer and confirm; it writes the docs and reads them back; you say yes | `docs/align/<topic>/` with `alignment.md` (`Aligned: yes`), `spec.md`, `adr/`, `glossary.md`; never committed |
| [`ticket`](development/plan/ticket/SKILL.md): work is agreed, no ticket yet | `/ticket docs/align/csv-export` | The AI drafts the ticket from the align docs, shows it, and creates it on your yes | One tracker ticket in Ready; `Ticket:` filled in `alignment.md` |

#### Kanban

| Skill and when | Example | How it runs | You end with |
| --- | --- | --- | --- |
| [`write-plan`](development/plan/write-plan/SKILL.md) (`/plan`): work is agreed, record it | `/write-plan CSV export for reports` | The AI branches from fresh `origin/main`, writes the plan, commits, pushes | `docs/plans/YYYY/MM/YYYY-MM-DD_<topic>.md` and one draft PR |
| [`implement`](development/build/implement/SKILL.md): a plan exists, code is next | `/implement docs/plans/2026/12/2026-12-01_csv-export.md` | The AI spawns workers; they edit, test, commit, push | Code and tests on the plan's branch, one PR |
| [`review`](development/review/review/SKILL.md): the diff needs a verdict | `/review 42 docs/plans/2026/12/2026-12-01_csv-export.md` | The AI picks the review stages the diff needs, runs them read-only, then the regression gate | Verdict (approve or fix required), stages run, findings table, regression status |
| [`verify`](development/build/verify-change/SKILL.md): put proof on the PR | `/verify 42` | The AI runs the plan's system and api checks and scripts, then fills the PR description | PR description led by Proof, with Try it and a Review guide |
| [`watch`](development/ship/watch/SKILL.md): PR is open, wait for green | `/watch 42` | The AI polls the PR until merged, closed, or its [end time](rules/loop-limits.md), retries flakes, fixes real CI failures, reports review threads | Report: PR URL, pipeline state, unresolved threads, fix rounds. Never merges |
| [`deploy`](development/ship/deploy/SKILL.md): PR is merged, wait for PROD | `/deploy 42` | The AI follows merge, main pipeline, and release read-only, up to its [end time](rules/loop-limits.md); on failure it reports the log tail and asks | Deployed-to-PROD proof (deploy link or served version) handed to Monitor. Never acts |

#### Bridge

| Skill and when | Example | How it runs | You end with |
| --- | --- | --- | --- |
| [`monitor`](development/ship/monitor/SKILL.md): change is deployed to PROD | `/monitor window=2h cadence=10m plan=docs/plans/2026/12/2026-12-01_csv-export.md` | The AI checks the plan's signals each tick until the window [ends](rules/loop-limits.md), read-only, and asks before any action | Dated log under `docs/monitor/` and a verdict: healthy, degraded, or unknown |

### Other groups

One well-known skill from each group.

| Skill and when | Example | How it runs | You end with |
| --- | --- | --- | --- |
| [`tdd`](engineering/tdd/SKILL.md) (engineering): behavior change that needs tests | `/tdd docs/plans/2026/12/2026-12-01_csv-export.md` | The AI lists the seams, then loops: one failing test, the least code that passes | Tests at the plan's seams, each seen failing first |
| [`explain-code`](understand/explain-code/SKILL.md) (understand): a bug that must be seen | `/explain-code the stale-snapshot rollback in the task queue` | The AI re-verifies the bug against the source, pins real numbers, builds a before/after simulation | Self-contained animated HTML saved next to the plan doc |
| [`email-style`](writing/email-style/SKILL.md) (writing): outbound email in a plain voice | `/email-style reply to the vendor about the renewal date` | The AI drafts a nested outline; you review | A `draft-<topic>.md` file. Never sent |
| [`presentation`](writing/presentation/SKILL.md) (writing): a deck or talk | `Make a deck about the new onboarding flow` | The AI proposes slide headlines; you confirm; it builds from the template | Single-file HTML deck, `./presentations/<deck>/<deck>.html` by default |
| [`setup-repo`](repo/setup-repo/SKILL.md) (repo): guardrails for a repo | `/setup-repo ~/code/my-repo` | The AI detects the repo, prints a plan that writes nothing, applies on your yes, then verifies | Hooks, rules, and skill links per profile; verify result; nothing committed for you |
| [`weekend-list`](life/weekend-list/SKILL.md) (life): a paper plan for the weekend | `Build me a printable weekend checklist` | The AI buckets items into Carryover, Weekend, Weekday prep and checks the sheet | One US Letter checklist, no URLs. Printed only when you ask |
| [`context-reuse`](experimental/context-reuse/README.md) (experimental): carry state across sessions | `Continue from prior sessions` | Install by hand. The AI reads `STATE.md` and 1 to 2 summaries, not transcripts | Updated `STATE.md` and a dated `summaries/YYYY-MM-DD-<slug>.md` |

## Commands

The stages, one at a time, by zone:

- Upstream: `/discover` and `/intake` (no letter) — find the work and triage it
- `/align` (A) — agree the work with the human
- `/ticket` (T) — file the ticket when none exists; the card lands in Ready
- Kanban: `/plan` (P) — pull the top Ready card under the WIP limit, write it down
- `/implement` (I) — make it work
- `/review` (R) — check it against the plan
- `/verify` (V) — prove it on the pull request
- `/watch` (W) — wait for a green pipeline before merge
- `/deploy` (D) — follow the merge to PROD
- Bridge: `/monitor` (M) — watch the live change; results go back to `discover` and `intake`

String the letters to run a turn. `/apirvw` is A through W. `/apirvwdm` adds Deploy and Monitor and closes the turn. `/atpirw` adds Ticket after Align.

[![License: MIT](https://img.shields.io/badge/license-MIT-2F9E8F)](LICENSE)
