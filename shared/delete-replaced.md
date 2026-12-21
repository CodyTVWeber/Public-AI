# Delete what a change replaces

By default, the change that replaces something deletes the deprecated, unused, and dead code, configs, files, backups, and docs — in the same change, or as the next PR when the same change cannot. What counts as dead or dangling: [dead-code](dead-code.md).

Do not hoard retired paths. Git history is the rollback.

## Never leave

- A parallel replaced path ("keep the prior version around just in case")
- `.bak` / `.old` copies in the tree
- Commented-out code ([ban-comments](ban-comments.md))
- Dual code paths or flags kept for the replaced way
- A stale installer, template, generator, deploy or predeploy step, scheduler or service unit, or copy that could reinstall or bring back the replaced version. Search every such reference; remove or update it

## Migrate or move

When a change migrates or moves a store, API, table, or similar cutover, verify create, read, update, and delete each hit the replacement. Show evidence for each. Any of those still on the replaced path means the move is incomplete.

## Exception

Owner says keep it: record why and a removal condition. No other exception.

## Example

A service runs a replacement script. The prior service unit and its installer stay in the repo. A following deploy reinstalls the replaced version.

## Not this rule

| Keep | Why |
|---|---|
| Vendor redirects (`CLAUDE.md` → `AGENTS.md`) | Pointers, not a replaced path ([agent-source](agent-source.md)) |
| Historical docs | The superseded file stays ([docs-current-or-dated](docs-current-or-dated.md)) |
| `copies.list` install copies | Keep in sync; they are not backups |
| Expand → migrate → contract across stacked PRs | Contract is required and is that next PR ([small-mrs](small-mrs.md#stacks-one-ticket-safest-first)) |

## Enforcement

- Agent judgment on every replacement
- `setup-repo` copies this file into the target `.ai/rules/`
