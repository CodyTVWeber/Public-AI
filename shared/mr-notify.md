# MR notify

A script, not an AI, tells reviewers when a PR/MR goes draft → ready ([muscles-and-skeleton](muscles-and-skeleton.md)). No config for the repo → nothing is posted.

## How

`repo/mr-notify/mr-notify.mjs scan` (`--dry-run` prints, posts nothing):

1. Lists your open MRs with `glab`
2. Remembers each MR seen as draft; one seen draft and now ready is posted once
3. Posts the rendered message to the matching block's `webhook`

Run it on a schedule (cron or launchd, every few minutes). First run posts nothing; it only records drafts. A failed post retries on the next run.

## Config

User-level `${XDG_CONFIG_HOME:-$HOME/.config}/public-ai/mr-notify`, `chmod 600`: the webhook is a secret and the targets are private. Never in a repo.

Blocks headed `[<glob>]`, matched against the MR's `host/group/project`; first match wins. One `key: value` per line; blank lines and `#` ignored.

| Key | Meaning | Absent |
|---|---|---|
| `webhook` | URL of the chat tool's incoming webhook for the channel | block skipped |
| `format` | Template for an MR in a stack. Fields `{n}`, `{total}`, `{title}`, `{url}`; `\n` = new line | `{title}\n{url}` |
| `format_single` | Same, for an MR not in a stack | `format` |

Stack position: a branch chain among your open MRs (an MR targeting another's source branch). `{title}` drops a `Draft:` prefix.

Example (fake values):

```
[example.com/acme/shop/*]
webhook: https://hooks.example.com/abc
format: MR {n}/{total} - {title}\n{url}
format_single: {title}\n{url}
```

## Agents

- Never post this message by hand: the script already did, or will on its next run
- Setup help only: writing the config block, `--dry-run`, the schedule
- The post body is an adaptive card, which Teams Workflows webhooks accept; another chat tool needs its payload added to `mr-notify_core.mjs` with a test
