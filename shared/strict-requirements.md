# Strict requirements

When a job has a numbered set of requirements (Criteria `AC-n`/`C-n`, or a numbered list): persist them as data, write one test per id before product code, and report each id at verify. Scan, map, and review stay in [criteria-list](criteria-list.md). A fail stays a fail: [tests](tests.md).

## Sidecar

Path: `<plan-stem>.requirements.json` next to the plan file. Same git commit as the plan. Skip when the plan has the criteria skip line and no sidecar.

```json
{"requirements":[{"id":"C-1","text":"…","source":"path:line","test":"path:line"}]}
```

| Field | Meaning |
| --- | --- |
| id | Same id as the Criteria row (`AC-n` or `C-n`) |
| text | The requirement, one item |
| source | Plan or origin `file:line` |
| test | The test that maps to this id, `file:line`. Empty only until that test exists (`--pending`) |

`development/build/verify-change/scripts/verify-change_check-requirements.sh` owns shape, mapping, and pass/fail. `--help`.

## Tests

Before product code: one test per id. The test name or the cited line contains the id. [tdd](../engineering/tdd/SKILL.md). Empty `test` once implement starts is a miss.

## Verify

Run the suite, then the checker `--run`. Each id: `pass` or `fail`, with `source` and `test` as `file:line`. Never skip, delete, or weaken a test to force a pass ([tests](tests.md)).
