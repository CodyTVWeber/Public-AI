---
name: outcome-discover
description: Discovery AIs for a priced engagement. Record domains and gap labels. No score and no price.
min-tier: standard
---

# outcome-discover

Step 1 of 10. Index: [outcome-billing](../README.md). Next: [outcome-grade](../outcome-grade/SKILL.md).

## Does

Discovery AIs. One pass per domain the engagement names. Record outcomes, constraints, and domains.

Each domain: `id`, `gap` of `covered`, `partial`, or `absent`, and one sentence of evidence. JSON shape: `node engineering/outcome-billing/scripts/outcome-billing_grade.mjs --help`.

Security, ux, seo, or company: fill the matching [worksheet](../templates/). Scales: [grades](../references/outcome-billing_grades.md). A worksheet does not set a price.

## Does not

- Score a domain
- Set `fixed_bill_usd`
- Start [request](../../../development/request/SKILL.md)

## Stop

A domain with no `gap` label: stop and report. Do not guess the label.
