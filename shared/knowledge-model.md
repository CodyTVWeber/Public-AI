# Knowledge model

One model, many views. Knowledge spanning several artifacts (docs, contracts, plans, specs, diagrams) lives in one model; every artifact is generated from it. [source-of-truth](source-of-truth.md) at artifact scale.

## Core: a generic reference system

The referencing system is the product. Domain plugs in as reference kinds.
- Kind: a typed thing that repeats, with a cardinality (`1:1`, `1:N`, `M:N`) and one canonical source
- Id: stable, never renamed silently. Anchor: where defined. Mention: where used
- Check: OK, DANGLING (mention without anchor, or anchor never used), DUPLICATE (breaks cardinality)
- Views: markdown, HTML, PDF, diagrams; each a pure function of the model. Never hand-edit a view; change the model or generator, rebuild
- Click through: every mention links to its page; every page lists back-links; relative links so `file://` and HTTP both work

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

## Reference and next
Kit (zero-dep `.mjs`, vendorable): [shared/knowledge](knowledge/README.md). First consumer [contract-pipeline](../development/contract-pipeline/) registers Requirements and Definitions. Diagrams: [flow-diagram](../understand/flow-diagram/SKILL.md) (`ref` / `href`).

| Lifted into the kit | Stays in contract-pipeline |
|---|---|
| Kind registry, cardinality checks, OK/DANGLING/DUPLICATE | Registrations, `requirementNodes` |
| Definition index, id patterns, notes | Heading, section, exhibit scan (`refs.mjs`, `ref-text.mjs`) |
| Mapping state, link problems, structural errors | Tiers, scoring, acceptance, coverage report |
| Browse UI, site link and back-link check | Page layout, theme, skins, matrix, `LAYERS` |
Next: a planning-docs consumer registers its kinds; lift page layout and the idempotent-build check when it needs them.
