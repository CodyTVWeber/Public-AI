# Sub-intake

A sub-intake reads its own input and prints one JSON object per admitted item. It does not write the issue and it does not route. Empty stdout means nothing was admitted. Exit 0 on a clean drop. Exit 2 on bad args.

`scripts/check-signal.mjs` accepts the object. `scripts/lib/signal.mjs` builds it.

| Field | Required | Meaning |
| --- | --- | --- |
| `source` | yes | `logs`, `bug-form`, `feature-form`, `ci`, `vuln`, `perf`, `replay` |
| `source_id` | yes | Stable id from the source |
| `kind` | yes | `bug` or `feature` |
| `title` | yes | One line |
| `greenfield` | no | `true` when no product surface exists. `kind` `feature` is greenfield when the issue is written |
| `occurred_at` | no | Timestamp from the source |
| `raw_ref` | no | Pointer to the original payload |
| `expected` | no | What should happen |
| `actual` | no | What did happen |
| `desired` | no | What the person wants instead |
| `context` | no | Source facts the issue keeps |

| Sub-intake | Admits when | Maps into |
| --- | --- | --- |
| [intake-logs](../intake-logs/SKILL.md) | `level` is `error` and `message` contains the pattern | `actual` is the message. `context` is level and service. `kind` `bug` |
| [intake-bugs](../intake-bugs/SKILL.md) | Form has `title` and `actual` | `expected`, `actual`, `desired`. `context` is `steps`. `kind` `bug` |
| [intake-ci](../intake-ci/SKILL.md) | `conclusion` is `failure` | `title` is the check name. `actual` is `log_tail`. `kind` `bug` |
| feature-form | `title` and `desired` are set | `kind` `feature`. `greenfield` true. `desired` is the ask |
| vuln | An identifier and a package are set | `title` is the identifier. `actual` is the advisory. `kind` `bug` |
| perf | A metric crosses a stated line | `actual` is the metric. `context` is the baseline. `kind` `bug` |
| replay | A session id and a failing step are set | `context` is the steps. `actual` is the last step. `kind` `bug` |

feature-form, vuln, perf, and replay are rows in this table. They have no script.
