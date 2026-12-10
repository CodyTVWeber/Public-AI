---
name: update-dependencies
description: Bump outdated packages on a cadence, open one deps/ PR, and auto-merge when checks pass. Use for "update dependencies", "bump packages", or when the dependency-update Cursor Automation runs.
---

# Update dependencies

Rules: [cursor-automation.md](references/cursor-automation.md). Shared workers, ladder shape, PR storage, notify how: [cursor-automations](../../../shared/cursor-automations.md).

One automation per repo. Existing packages only. All checks green → auto-merge. Ladder models, repos, and checks live in the job file.
