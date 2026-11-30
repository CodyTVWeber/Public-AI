# Chase the root cause

An open issue is followed to the root cause. A first plausible stop is not the end.

Make every fix this agent can make. An action this agent cannot perform (a login, a secret, a click on a site it cannot reach) gets exact human steps: where to go, what to set, and how to tell it worked. Then stop.

**Scope:** every task. `setup-repo` copies this file into `.claude/rules/` with the rest.

## What to do

| State | Action |
| --- | --- |
| Cause still a guess | Keep looking |
| Cause known, fix is in this agent's hands | Make the fix |
| Cause known, fix needs a human | Exact steps, then stop |

## Enforcement

- Agent judgment on every task
- `setup-repo` install copies this file into the target `.claude/rules/`
