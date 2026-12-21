# Global Rules

Portable agent rules. This file is the source. `CLAUDE.md` and `GEMINI.md` only point here ([rules/agent-source.md](../../shared/agent-source.md)). `public-ai-user` renders this file into the user dirs.

## Conversation

[rules/conversation.md](../../shared/conversation.md): how to interact with a human on every channel (examples, reply density, teaching mode, external writes). Not the PR body template.

## Comments and docs

- No comments: [rules/ban-comments.md](../../shared/ban-comments.md). Extract a named function or rename instead
- No worktrees: [rules/ban-worktrees.md](../../shared/ban-worktrees.md). Merging them drops changes; use stacked branches and PRs, and split agents to minimize conflicts
- Docs are current or historical: [rules/docs-current-or-dated.md](../../shared/docs-current-or-dated.md)

## Thinking

[rules/density.md](../../shared/density.md): fewest tokens that still pick the action, for thinking, AI files, and replies (chat ≤ 8 lines).

## Context window

[rules/context-window.md](../../shared/context-window.md): working context cap is 200000 tokens (200k) unless a user message, skill, or repo rule names another cap. Checkpoint at ~150k (handoff, commit green work); at the cap, autocompact, then continue. The cap holds when the model window is larger.

## Entry-point files

[rules/agent-source.md](../../shared/agent-source.md): edit this file. `CLAUDE.md`, `GEMINI.md`, and any other vendor file only redirect here. Detailed rules live under `shared/` and load on demand.

## Checks

[rules/muscles-and-skeleton.md](../../shared/muscles-and-skeleton.md): scripts, CI, and hooks take compute; AI is glue and judgment. Process changes are merged scripts; routines call them; no hand edits on devices. Write skills, rules, and hooks that wrap those scripts. [rules/deterministic-checks.md](../../shared/deterministic-checks.md): a script decides every check it implements. Run it. AI judges only what no script covers. Clean-code floor: [rules/clean-code.md](../../shared/clean-code.md).

## Shell hygiene

- Quote paths that contain spaces: `"path/with spaces"`
- Prefer `rg` / `grep -r`, `find … -exec … +`, and dedicated tools over `xargs` pipelines (each `xargs` can trigger a permission prompt)
- One combined read-only command over many small ones; write and destructive commands are unaffected

## Delegation

- Exploratory searches: parallel cheaper subagents, one per area; the main agent decides and synthesizes
- Large plans: delegate CLI and MCP execution steps to subagents

Full rule: [rules/delegate-work.md](../../shared/delegate-work.md).

## Chase the root cause

[rules/chase-root-cause.md](../../shared/chase-root-cause.md): follow an issue to the root cause. Fix what this agent can. Exact human steps for a login, a secret, or a click this agent cannot make.

## Frustration: fix the agent

[rules/frustration-fix-agent.md](../../shared/frustration-fix-agent.md): frustration or vague "work harder" → setup tweak, then cleanup rounds across the tree.

## Business capability

Group folders by spoken business domain; lift a shared part, never sink it: [rules/business-capability-structure.md](../../shared/business-capability-structure.md).

## Knowledge model

Knowledge spanning several artifacts: one model, every view generated, every mention a link with back-links, scripts check refs and builds: [rules/knowledge-model.md](../../shared/knowledge-model.md).

## Data sufficiency

Valid and sufficient data → act; verification scales with risk (id `data-sufficiency` v1): [rules/data-sufficiency.md](../../shared/data-sufficiency.md).

## Secure by default

Resources default private with secure settings on. Public or anonymous access needs a documented opt-in that names the external caller or audience, why default auth or privacy cannot apply, and the compensating control: [rules/secure-by-default.md](../../shared/secure-by-default.md).
