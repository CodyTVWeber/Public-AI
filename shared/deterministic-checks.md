# Deterministic checks

Split: [muscles-and-skeleton.md](muscles-and-skeleton.md). A script's result is the decision. Run the script. Do not re-judge a finding it emitted, and do not eyeball a check it implements.

| Check | Script |
|---|---|
| File size, function order, length, params, nesting, guard wraps, comments, magic numbers, mutation, boolean flags, duplicate strings, inline try/catch, layer folders, train wrecks, mutable globals | `code-quality-check.sh` |
| Docs: current state or dated snapshot | `lint-docs.sh` |
| MR size | `check-mr-size.sh` (reads `.mr-size` `repo_type`) |
| Script language | `check-languages.sh` |
| DB outcome in tests | `check-db-outcome.sh` |
| Default-deny SQL tables | `check-default-deny.sh` |
| Backup evidence before medium or high deploy | `repo/ai-risk/scripts/check-backup-evidence.sh` |
| Migration history repair needs owner approval + backup trailers | `repo/ai-risk/scripts/check-migration-repair.sh` |
| Relative markdown links | `check-links.sh` |
| Import cycles (code-file graph) | `check-import-cycles.sh` |
| Complexity hotspots (lines, branches, tests, folders) | `check-complexity.sh` |
| Coverage before simplify (target line/branch % or colocated exercise) | `check-coverage.sh` |
| Architecture layers / feature groups | `check-architecture.sh` |
| Stable dependencies (Ca/Ce/I) | `check-stability.sh` |
| Dead code and dangling refs | `dead-code_scan.sh`, `dead-code_dangling-refs.sh`, `dead-code_test-only.sh` |
| Copy drift | `check-copies.sh` |
| Net word growth of a doc or model tree across a fold step | `growth-check.sh` |
| Tracked root names vs allowlist | `repo/check-root.sh` |
| Criteria source types, table, and review evidence | `write-plan_check-criteria.sh`, `review_check-criteria.sh` |

- Repo-local `lint-clean-code.sh BASE` runs the comment and banner grep, then the same `code-quality-check.sh` rules
- Thresholds and skips: `code-quality-check.sh -h`. `CC_SKIP=1` and `CLEAN_CODE_SKIP=1` skip a run and say so; fix the code instead
- AI judges only what no script covers: one definition per business rule, names that match docs, which extraction is the right boundary ([clean-code.md](clean-code.md)), and which second edit site breaks easy to change ([easy-to-change.md](easy-to-change.md))
- Review reads the script output first ([review-code-quality](../development/review/review-code-quality/review-code-quality.md))
