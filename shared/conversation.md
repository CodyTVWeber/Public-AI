# Conversation with humans

Every human-visible message: chat, voice, email, tickets, comments, forge threads. Not PR-only. PR section shape is [development/build/verify-change/assets/pr-body.md](../development/build/verify-change/assets/pr-body.md) (template + `check-pr-body.sh`); conversation rules here do not replace it.

| Topic | Rule |
|---|---|
| Mid-conversation correction or frustration | [frustration-fix-agent.md](frustration-fix-agent.md) (harvest, learn, lookback) |
| Illustrative phrasing | [conversation/examples.md](conversation/examples.md) |
| Reply shape and density | [density.md](density.md) |
| What plain verbs mean: fix, go, see, check | [conversation/vernacular.md](conversation/vernacular.md) |
| Walk-through on request | [conversation/teaching-mode.md](conversation/teaching-mode.md) |
| People named: resolve, name, mention | [conversation/people.md](conversation/people.md) |
| External writes others see | [conversation/external-system-writes.md](conversation/external-system-writes.md) |
| Handoff to a person | Steps to try the result, and what the person should see. PR section shape stays the platter |

- Open an app in an IDE or editor: open the app's repo root, never a child module (`backend/`, `frontend/`, `service/`, Maven or Gradle module). The IDE needs the root to see every module, shared config, and VCS

Related: density [density.md](density.md); frustration signal [frustration-fix-agent.md](frustration-fix-agent.md).