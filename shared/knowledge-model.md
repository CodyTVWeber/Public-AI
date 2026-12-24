# Knowledge model

One model, many views. Knowledge spanning several artifacts (docs, contracts, plans, specs, diagrams) lives in one model; every artifact is generated from it. [source-of-truth](source-of-truth.md) at artifact scale.

## Pack embodiment

This pack is the canonical embodiment of how development works. Generified learnings from coaching and project work land here as structured subparts — rules, skills, references, scripts — not as chat leftovers or one-off project notes. [learn](../repo/learn/SKILL.md) ships them; consumers install the pack.

## Core: a generic reference system

The referencing system is the product. Domain plugs in as reference kinds.
- Kind: a typed thing that repeats, with a cardinality (`1:1`, `1:N`, `M:N`) and one canonical source
- Subpart: a part may hold parts (a gap's steps), each with its own state and evidence; views show progress (`1 of 3 done`), and the parent's state follows from its parts
- Id: stable, never renamed silently. Anchor: where defined. Mention: where used; check: OK, DANGLING (mention without anchor, or anchor never used), DUPLICATE (breaks cardinality)
- Views: markdown, HTML, PDF, diagrams; each a pure function of the model. Never hand-edit a view; change the model or generator, rebuild. Click through: every mention links to its page; every page lists back-links; relative links so `file://` and HTTP both work

## Find kinds by repetition

Whatever repeats is a kind: a fact, entity, relationship, business rule, term, requirement. It repeats in 2+ places → one canonical source plus references ([DRY](business-capability-structure.md#dry) thresholds, [easy-to-change](easy-to-change.md)). Repeats often = valuable: keep it DRY and easy to change.

| Domain | Kinds |
|---|---|
| Contracts | Requirements (`M:N`, per-link status and commentary), Definitions (`1:N`, term or acronym to uses) |
| Planning docs | Systems, flows, flow edges, tickets, questions, decisions, rules |

## Check

A script decides each ([deterministic-checks](deterministic-checks.md)); gate is 0 on all.
| Check | Fails on |
|---|---|
| Refs, links | Dangling, duplicate, unused anchor, broken link, missing back-link |
| Build, model rules | Second build differs; a rule returns a violation (`node:test`) |
| Provenance | A fact `by: fast` lacks a higher-tier `verifiedBy` ([pick-model](pick-model.md#verify-up)); optional per model |

Tests assert structure and refs, never exact prose or counts, so a content cut never breaks them. A fold must not grow the total; docs carry word budgets the build enforces ([budget](knowledge/budget.mjs)); rules in [edit-reduce-add](edit-reduce-add.md#fold-findings).

## Todo from gaps

A gap becomes a todo only through `resolveBy`, ranked steps of methods; never authored todo text. AI hands-on beats asking humans.
- Ladder: local run in a sandbox, observe telemetry (read-only), query data, read code, read docs or tickets, ask a human (intent, ownership, decisions only). Safe play: AI plays in the local sandbox, then watches the data flow at checkpoints. Safety: local-write, read-only, never-write; only the local run writes, only at local-write
- Rules: every open gap has a resolveBy; refs resolve; steps ordered by rank, human never before AI; no `nextSteps`; owner and scenario refs resolve. Repeats become kinds: a person or scenario that recurs is an entity, and a play (one action closing many gaps) is derived by grouping steps on that ref, never authored

## Reference and next
Kit (zero-dep `.mjs`, vendorable): [shared/knowledge](knowledge/README.md). First consumer [contract-pipeline](../development/contract-pipeline/) registers Requirements and Definitions. Diagrams: [flow-diagram](../understand/flow-diagram/SKILL.md) (`ref` / `href`). Lifted into the kit: kind registry and cardinality checks, definition index, id patterns, mapping state, browse UI, site link check. Stays in contract-pipeline: registrations, heading and exhibit scan, tiers, scoring, page layout, skins.
