---
name: update-dependencies
description: Detect outdated packages. The Cursor Automation emits one intake signal per package. Use for "update dependencies", "bump packages", or when the dependency-update Cursor Automation runs.
---

# Update dependencies

Rules: [cursor-automation.md](references/cursor-automation.md). Shared detect-and-emit: [automations](../../../shared/automations.md).

One automation per repo. Existing packages only. The job emits signals; the full chain starts at `request`.
