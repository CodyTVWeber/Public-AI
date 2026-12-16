# Domain output

Scales: [outcome-billing_grades](../references/outcome-billing_grades.md). This record does not set `fixed_bill_usd`.

```json
{
  "domain": "security",
  "ai_friendliness_score": 0,
  "est_human_hours": {
    "monitoring": 0,
    "direction": 0,
    "qa_verification": 0,
    "maintenance": 0
  },
  "est_ai_compute_cost": 0,
  "admin_overhead": 0
}
```

| Field | Value |
| --- | --- |
| `domain` | {{security, ux, seo, or company}} |
| `ai_friendliness_score` | {{0–100}} |
| `est_human_hours.monitoring` | {{hours}} |
| `est_human_hours.direction` | {{hours}} |
| `est_human_hours.qa_verification` | {{hours}} |
| `est_human_hours.maintenance` | {{hours}} |
| `est_ai_compute_cost` | {{number}} |
| `admin_overhead` | {{number}} |
