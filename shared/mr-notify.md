# MR notify

After a PR/MR goes draft → ready, tell reviewers where the repo says to. No config for the repo → do nothing, silently.

## Config

First match wins:

1. Tracked `.mr-notify` at the repo root
2. User-level `${XDG_CONFIG_HOME:-$HOME/.config}/public-ai/mr-notify`: blocks headed `[<glob>]`, matched against the `origin` remote path (`host/group/project`); keeps targets private and leaves the repo untouched

One `key: value` per line; blank lines and `#` ignored.

| Key | Meaning | Absent |
|---|---|---|
| `tool` | Chat or messaging tool to post through (any connector the agent has) | none → skip |
| `target` | Where, as that tool names it (team and channel, room, list); ids allowed | none → skip |
| `format` | Message template. Fields: `{n}`, `{total}`, `{title}`, `{url}`; `\n` = new line | `{title}\n{url}` |
| `format_single` | Same, for an MR that is not part of a stack | `format` |

Example (fake values):

```
[example.com/acme/shop/*]
tool: chat
target: Shop squad / merge-requests
format: MR {n}/{total} - {title}\n{url}
format_single: {title}\n{url}
```

## Do

- Trigger: the draft → ready transition is confirmed, by the agent or by a human
- Post once per PR/MR from the main session ([external writes](conversation.md)); skip if already posted, or if it was never draft
- `{title}` drops the `Draft:` prefix; `{n}/{total}` is the stack position
- Message stays tiny: the template only; no summary, screenshots, or sign-off
- A post that fails → say so in the state line; never retry into another target

## Never

- Post a draft, re-post after edits, or post anywhere the config does not name
- Commit a private target (ids, internal names) to a public repo; keep it user-level
