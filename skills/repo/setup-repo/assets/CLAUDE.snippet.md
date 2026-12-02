## Clean code and small MRs

- Rules: [.claude/rules/clean-code.md](.claude/rules/clean-code.md), [.claude/rules/ban-comments.md](.claude/rules/ban-comments.md), [.claude/rules/ban-worktrees.md](.claude/rules/ban-worktrees.md), [.claude/rules/small-mrs.md](.claude/rules/small-mrs.md), [.claude/rules/docs-current-or-dated.md](.claude/rules/docs-current-or-dated.md), [.claude/rules/single-source-docs.md](.claude/rules/single-source-docs.md). Follow all of them on every change. No comments; no worktrees; docs = current or historical; one owner file per fact, link instead of copy
- While editing, write to those rules. Analyzer, lint, pre-commit, and pre-push fail the change on a miss. Fix the code; never bypass
- Self-check touched files before each commit. One concern per MR. App code warns past 400 and blocks past 800; support warns past 800 and blocks past 1600; docs warn past 2000 and block past 4000. The three totals are separate on the same MR
- Stacked MRs: safest first, riskiest last (cutovers, destructive steps, behavior changes on top) so a revert isolates the risk
- Size checks: `scripts/clean-code/check-mr-size-app.sh`, `check-mr-size-support.sh`, `check-mr-size-docs.sh`
