## Clean code and small MRs

- Rules: [.ai/rules/clean-code.md](.ai/rules/clean-code.md), [.ai/rules/easy-to-change.md](.ai/rules/easy-to-change.md), [.ai/rules/ban-comments.md](.ai/rules/ban-comments.md), [.ai/rules/ban-worktrees.md](.ai/rules/ban-worktrees.md), [.ai/rules/small-mrs.md](.ai/rules/small-mrs.md), [.ai/rules/docs-current-or-dated.md](.ai/rules/docs-current-or-dated.md). Follow all of them on every change. No comments; no worktrees; one reason to change lands in one place; docs = current or historical
- While editing, write to those rules. Analyzer, lint, pre-commit, and pre-push fail the change on a miss. Fix the code; never bypass
- Self-check touched files before each commit. One concern per MR. In `standard` mode, app code warns past 600 and blocks past 1200; support warns past 1200 and blocks past 2400; docs warn past 3000 and block past 6000. The three totals are separate on the same MR. `documentation` and `risk-based` in `.mr-size` turn that hard block off
- Stacked MRs: safest first, riskiest last (cutovers, destructive steps, behavior changes on top) so a revert isolates the risk
- Size checks: `scripts/clean-code/check-mr-size-app.sh`, `check-mr-size-support.sh`, `check-mr-size-docs.sh`
