Date: 2026-12-11

# Fixed-fee engineering contract review lenses

As of 2026-12-11. Generic packet review. No client, no fee figures, no live section ids. Current procedure: [contract-review](../development/review/contract-review/SKILL.md).

## Standard clauses

| Family | Holds |
|---|---|
| Parties | Buyer / vendor roles, named packet, effective date |
| Scope | Named Deliverables, in/out of scope, change path |
| Fee | One fee locus, what the fee includes, change-order path |
| Exhibits | Attached schedules, labeled, listed on the cover |
| Precedence | Signed packet beats cover note and mail; exhibit vs body |
| Schedule | Milestones, business vs calendar days, holiday/closure rule |
| Acceptance | Written accept/reject, period, deemed-accept on silence |
| IP | Work Product assignment, background license, residuals |
| Confidentiality | Packet facts, survival, return/destroy |
| Security | Controls, incident notice, subprocessors |
| AI tools | Disclosure of tools, data use, no silent training |
| Warranty | Clock start (Acceptance, not signature), cure |
| Liability | Cap, excluded damages, carve-outs |
| Indemnity | IP, breach of confidentiality, third-party claims |
| Termination | For breach, for convenience (if any), wind-down |
| Final fee | Unpaid accepted work, no double bill on exit |

## Red flags

| Flag | Trap | Scan |
|---|---|---|
| Double-charge | Same fee phrase in body and an exhibit, or "also billed" beside "included" | Phrase in 2+ files; trigger `also billed` |
| Unattached / conditional exhibit | Listed "if any" with no file, or a file the cover never lists | Ledger missing / extra / unattached |
| Precedence trap | Cover note or email beats the signed packet | `prevail` + cover/email |
| Acceptance deadlock | Written approval, no period, no deemed-accept | Missing `deemed accepted` and missing a days-to-act rule |
| Holiday / closure collision | Milestones on calendar days with no holiday rule, or closures unnamed | `calendar day` without holiday/closure |
| Warranty-clock drift | Warranty starts on signature/effective date, not Acceptance | `warranty` + `effective date` / `execution` |
| Blanket AI data | Any input may train models; unrestricted vendor use | `train models`, `unrestricted` + data |
| Broken cross-reference | Exhibit/Section/Schedule named and absent | xref dangling |

## Verification methods

| Method | Input | Output |
|---|---|---|
| Document-set ledger | Pack dir + expected list | Present, missing, extra, conditional-unattached |
| Source-of-truth table | Clause family → winning file | One locus per family; fee and scope each have one |
| Defined-term ledger | `"Term" means` vs listed terms | Defined; listed-but-undefined |
| Trigger-phrase scan | Lens checks JSON | present / absent / multi-file hits |

Run order: ledger → xref → 10 lenses (one worker each) → early-exit after two consecutive clean rounds. Report-only.

## Related

- Skill: [contract-review](../development/review/contract-review/SKILL.md)
- Checks: [contract-review_lens-checks.json](../development/review/contract-review/references/contract-review_lens-checks.json)
