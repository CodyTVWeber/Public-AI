# Domain grades

Flow: [outcome-billing_pipeline](outcome-billing_pipeline.md). Score script: [outcome-grade](../outcome-grade/SKILL.md) (`covered` 0, `partial` 1, `absent` 2). These scales are evidence on the worksheets. They do not set `fixed_bill_usd` and they do not replace that score.

## Security

Severity: `low | medium | high | critical`.

| `percentile_vs_median` | `severity` |
| --- | --- |
| `< 50` | `low` |
| `50 ≤ p < 75` | `medium` |
| `75 ≤ p < 90` | `high` |
| `≥ 90` | `critical` |

| Field | Meaning |
| --- | --- |
| `breach_p10` | Lower percentile of estimated annual breach probability |
| `breach_p50` | Median |
| `breach_p90` | Upper percentile |
| `industry_median` | Industry-median annual breach probability for the company type |
| `percentile_vs_median` | Org `breach_p50` as a percentile of the industry distribution |
| `confidence_lo` | Lower bound of the 80% band on `breach_p50` |
| `confidence_hi` | Upper bound of the 80% band on `breach_p50` |
| `confidence_width` | `confidence_hi - confidence_lo` |
| `severity` | From the table above |

Worksheet: [outcome-billing_gap-security](../templates/outcome-billing_gap-security.md). Review: [review-security](../../../development/review/review-security/SKILL.md).

## UX

Lovability grade `A | B | C | D | F` per dimension and overall. Dimensions: clarity, delight, accessibility, empty, loading, error, success. Overall is the worst dimension unless a person overrides it.

Bars: [ui-design](../../../development/plan/ui-design/SKILL.md), [ui](../../../development/shared/ui/SKILL.md), [ui-craft](../../../development/shared/ui-craft/SKILL.md), [ui-interaction](../../../development/shared/ui-interaction/SKILL.md). Review: [review-ui](../../../development/review/review-ui/SKILL.md). Worksheet: [outcome-billing_gap-ux](../templates/outcome-billing_gap-ux.md).

## SEO

Score `0–100` per dimension and overall. Dimensions: technical, content, authority, local. Overall is the mean of the four, rounded.

| Score | Band |
| --- | --- |
| `0–39` | fail |
| `40–59` | weak |
| `60–79` | pass |
| `80–100` | strong |

Worksheet: [outcome-billing_gap-seo](../templates/outcome-billing_gap-seo.md).

## Company

Type: `nonprofit | smb | mid-market | enterprise`.

Willingness to pay: `low | medium | high | unconstrained`. Signals: budget band, urgency (`low | medium | high`), prior spend class (`none | small | repeat | retained`).

Worksheet: [outcome-billing_gap-company](../templates/outcome-billing_gap-company.md).

## Worksheet record

Every worksheet also fills [outcome-billing_domain-output](../templates/outcome-billing_domain-output.md).

| Field | Type | Meaning |
| --- | --- | --- |
| `domain` | `security \| ux \| seo \| company` | Which worksheet |
| `ai_friendliness_score` | number `0–100` | How tractable the gap is for AI workers |
| `est_human_hours.monitoring` | number ≥ 0 | Human hours: monitoring |
| `est_human_hours.direction` | number ≥ 0 | Human hours: direction |
| `est_human_hours.qa_verification` | number ≥ 0 | Human hours: QA and verification |
| `est_human_hours.maintenance` | number ≥ 0 | Human hours: maintenance |
| `est_ai_compute_cost` | number ≥ 0 | AI compute note for the engagement |
| `admin_overhead` | number ≥ 0 | Admin overhead note for the engagement |

Hour notes may inform [estimate-calibrate](../../../development/estimate-calibrate/SKILL.md). The estimator still reads the calibrated mid and the engagement inputs. A blank worksheet field does not by itself refuse the packet.
