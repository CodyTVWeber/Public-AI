# Verify platter

The PR sections a reviewer follows to say yes.

| Section | Holds |
| --- | --- |
| Where | A link to each changed place (`path:line` or a forge permalink) and the screen URL or endpoint |
| Diagram | One mermaid of the changed hop. The changed node is the one Where links. Omit when the body says no behavior change |
| Proof | UI: images and/or video. Edge: the script path and its stdout. Otherwise the query, curl, or test output. Columns: Claim, Kind, Checked, Result |
| Try it | Literally runnable: **A** one `sh`/`bash`/`zsh` block, or **B** `<plan-dir>/try-it.sh` plus its one run command. Numbered steps only for what a script cannot do (look at a screen), each with what to see |

**A paste-and-run**: small, easy checks. At most 15 non-blank lines; variables (base URL, test id) at the top; local values, no secrets, no `<id>` placeholders; each check prints `PASS` or `FAIL`, and a `FAIL` shows the HTTP status or exit code (never only a grepped body, which prints empty on an upstream error). Run it in the reviewer's shell (zsh on macOS) before posting.

**B committed script**: anything bigger. `<plan-dir>/try-it.sh` (`scripts/plan-dir.sh <plan.md>` gives `dir`), run from the repo root as `bash <plan-dir>/try-it.sh`. Prints pass/fail per check, exits non-zero on any failure, local or test data only, `--help`. Throwaway: it proves this change, not a permanent test. Script implementers write it during implement when the plan's Verification names one.

`check-pr-body.sh` enforces A or B whenever Proof has a script, curl, query, log, or build row. Docs-only and screen-only bodies are exempt.

**Checked** is the command, script, or action that ran. **Result** is pass or fail plus the output the reviewer can see.

Docs-only: **Where**, and a Proof row that says no behavior change. No diagram and no invented media or scripts.