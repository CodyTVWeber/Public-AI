Human-facing tone and structure for every channel: [rules/conversation.md](../../../../../rules/conversation.md). This file is only the PR/MR section contract (`check-pr-body.sh`).

## What changed

`<behavior a reviewer can observe>`. Link the task or issue for the why.

## Where

- [`<path:line>`](<forge-permalink>) — `<screen URL or endpoint>`

## Diagram

```mermaid
flowchart LR
  Caller --> Changed
```

## Proof

UI: screenshots or a short video here first.

Non-UI: paste the script, query, or command output that proves it.

| Claim | Kind | Checked | Result |
| --- | --- | --- | --- |
| `<what the reviewer can see>` | image, video, script, query, log, or — | `<command, script, or action>` | `<pass or fail plus output>` |

Docs-only: one row, **no behavior change**, no media.

## Try it

One paste block bootstraps the committed script (`assets/try-it.sh`): throwaway system and API tests of this change, run for real, each check printing the full request and response (or observed output). Then the repo's system and API tests that cover the change, scoped to them, with full output. Never unit runners or an unscoped suite. Clones, builds, runs, checks, tears down. Inline checks only for a deployed URL. Numbered steps only for what a script cannot do.

1. Paste into a terminal: expect each check's request and response, every check `PASS`, exit 0 (`--keep` leaves the app up and prints the URL)

```sh
d=$(mktemp -d) && git clone -q --branch feat/slug https://forge.example/org/repo.git "$d" \
  && bash "$d/docs/plans/2026/12/2026-12-03_slug/try-it.sh"
```

2. Open `<screen URL>` (from `--keep`): `<what the reviewer should see>`

## Risk

`low`, `medium`, or `high`, with one line on why. Then: `Merge policy: <profile>` quoted from its source (`docs/rules/ai-merge-policy.md` or the org policy), and who must approve under it.

## Review guide

- **Size:** `<n>` changed lines in `<n>` files (generated and lock files excluded). `<n>` commits, one logical change each: read them in order
- **Start here:** `<file>`: the one file that explains the change
- **Look hard:** `<file:line>` `<why it is tricky or risky>` (list every hunk that deserves care)
- **Skim:** `<mechanical, generated, renamed or moved files>`
- **Not in this change:** `<what a reviewer might expect but is deliberately left out, and where it goes>`
- **Stack:** `<stands alone | link the parent and child PR/MR; never list the stack>` ([source-of-truth](../../../../../rules/source-of-truth.md))
- **Decisions to check:** `<the judgment calls where you want a second opinion>`

## Build

- Command: `<the project's check>`
- CI: `<link to this commit's run>`
- Result: `<one green line>`

## Rollback

How to undo: `revert this merge`, or the exact steps when it is not a clean revert (flag off, down migration, redeploy the previous build). For a high-tier change this section is required.