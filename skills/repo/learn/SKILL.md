---
name: learn
description: Mine the current conversation (and the session transcript when the host exposes one) for issues and learnings, then turn each into the most deterministic durable artifact - script, hook, rule, skill edit, or repo note. Host memory is the last resort. Use for "learn from this", /learn, a session-end retro, or after a frustration fix.
argument-hint: "[transcript path]"
---

# Learn

Turn what went wrong or right this session into something that stops the next miss. One learning, one artifact, one commit. Tweak what exists before adding anything new.

## 1. Harvest

- Read the conversation. Transcript path known (host context or argument) → run `scripts/harvest.mjs <path>` first; its hits are the candidate list, then add what it cannot see
- Signals: user corrections, frustration, repeated misses, denied tool calls and permission blocks, failed checks or hooks (false positives too), tool gaps (missing CLI, connector limit, rate limit), workarounds that worked, user-stated preferences, surprising facts about a system

## 2. Frame each learning

| Field | Content |
|---|---|
| Root cause | One line, chased past the first plausible stop ([chase-root-cause](../setup-repo/assets/rules/chase-root-cause.md)) |
| Evidence | Quote or turn number |
| Scope | This repo · all repos · this user · this org |

## 3. Find the owner, then pick the artifact

- First search rules, skills, hooks, scripts, and `AGENTS.md` for what already owns the topic (`git grep`)
- Owner found → edit it: widen a regex, add a test case, add a row or line, sharpen a trigger. Link instead of repeat
- New file only when nothing owns the topic, or the owner would break its budget or scope; say why in the read-back
- Pick by most deterministic first ([muscles-and-skeleton](../setup-repo/assets/rules/muscles-and-skeleton.md)), preferring an edit at each level over a new file one level up

| Learning type | Artifact | Where |
|---|---|---|
| Mechanical miss, check false positive or miss | Script, lint, or hook (+ test) | The script that owns the check; else `scripts/` |
| Always-on behavior | Rule | `rules/` (public) or private rules |
| Procedure gap or skill not followed | Skill or skill edit | The skill that owns the step |
| Fact about this repo | `AGENTS.md` line | That repo's `AGENTS.md` |
| Fact that cannot be public and has no repo owner | Host memory note, only after asking | Host memory |
| One-off | Nothing | Report as skipped |

Examples: [references/examples.md](references/examples.md).

## 4. Route for privacy

- Generic → Public-AI artifact (rule, skill, script, hook), never host memory. Memory is only for facts that cannot be public and have no repo owner, and then ask first
- Employer, person, or system-specific → private location (private rules, the work repo's own `AGENTS.md`); memory only when none owns it
- Never split one learning across both; strip the specifics or keep it private ([PRIVACY](../../../PRIVACY.md) when shipping here)

## 5. Read back, then apply

- One table: learning · artifact · path · edit/new (new → why no owner fits) · scope. Wait for approval per row (`yolo` or low-risk repo: act, then report)
- Apply approved rows via workers ([delegate-work](../setup-repo/assets/rules/delegate-work.md)); an approved memory note is a tiny write, do inline
- Commit per change; run the repo's checks; fix the code, never skip a check

## 6. Report

≤ 8 lines: what changed (path, commit), what was skipped and why, any human step left.
