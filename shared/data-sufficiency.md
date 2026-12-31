# Data sufficiency

Id: `data-sufficiency` · Version: `v1`

Valid and sufficient information in hand → act on it. Never re-ask ([bias-to-action](bias-to-action.md#ask-only-on-a-real-blocker)).

Verification scales with risk.

| Stakes | Do |
| --- | --- |
| Low (small reimbursement, a $20 shirt or gift split) | Process the data as-is. No extra confirmation |
| High (tax deductions, large amounts, anything wrong expensively) | Exactly one verification pass. Never a loop |

Related: ship without a confirmation round in low-risk repos ([bias-to-action](bias-to-action.md)); loop end times ([loop-limits](loop-limits.md)).

## Worked example: donor legal name

A donor record with a plain first and last name, and none of: suffix, middle initial, joint-gift or joint-filing marker, owner correction → that first + last string is the donor's legal name for giving templates, tax statements, and donor-name fields. Never flag it unknown. Never ask to confirm it. A blank or placeholder name (e.g. `N/A`) stays unknown.

## Source

Owner · 2026-12-15

## Enforcement

- Agent judgment on every task
- `setup-repo` copies this file into the target `.ai/rules/`
