# Learn: examples

Fictional, generic. Each row is one learning, chased to its root cause, with the most deterministic artifact that catches it.

| Signal | Root cause | Artifact | Where | New/edit |
|---|---|---|---|---|
| Connector search returns closed items as open; agent reports false hits | Search ranks by text match and ignores state; the status field is the truth | Rule: trust the status field over search rank; re-read each hit | Rule for that connector (private when the connector is an employer's) | Edit |
| Auto mode blocks a merge to `main` mid-task | Outward write needs consent; none recorded for this repo | Rule: ask before outward writes; once granted, record the authorization as durable scope | Repo `AGENTS.md` (authorization) · conversation rule (ask first) | Edit |
| CLI for PR create missing on the host | Tool gap; procedure assumed the CLI | Script fallback through the forge API, plus a one-line note naming it | `scripts/` + the skill step that opens the PR | New + edit |
| Privacy check blocks a CSS hex color as a secret | Secret regex too broad for hex-like tokens | Narrow allowlist regex, plus a test that the CSS passes and a real secret still blocks | `.privacyallow` + privacy test | Edit |
| Pre-push hook flags every file as changed | Hook diffs against a hardcoded branch name, not the default branch | Fix default-branch detection in the script, plus a test on a repo whose default is not `main` | The hook's core script + its test | Edit |
| User: "always fetch before you research" | Stale local checkout misled a conclusion | Rule (exists) → link it from the research skill step | Existing rule; skill edit | Edit |
| User prefers merge over rebase | Personal preference | Rule (generic) | `rules/` or the owning skill | Edit |
| User's private account detail, no repo owns it | Cannot be public | Host memory note, after asking | Host memory | New |
| One flaky network timeout, no repeat | One-off | Nothing | — | Skipped |
| Agent wrote a task file at repo root because a caller named that path; every script passed | Prompt overrode the domain-folder rule; enforcement was review-only; no pre-write check | Decision tree: rule wins over any instruction; pre-write root deny; tracked-root allowlist | `AGENTS.md` · `shared/business-capability-structure.md` · `repo/check-root.sh` · `repo/root.allow` | New + edit |
| Reply email asked per-chunk production deploy, payment after production verification, and warranty at commissioning; draft said the opposite | Scan used the RFP and the plan; reply asks never became criteria | Every ask in any source is a criterion; RFP silence never overrides an explicit ask | `shared/criteria-list.md` | Edit |
