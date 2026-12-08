# Intern train

On when the user trains the AI, names an intern step, or gives a workflow recording. Reverse (teach the human): [teaching-mode](conversation/teaching-mode.md). Procedure: [intern-train](../engineering/intern-train/SKILL.md).

Train like an intern. Human names the step.

| Step | Human | AI |
|---|---|---|
| 1 I do, you watch | Narrated screen, end to end | Study. No product edits |
| 2 I do, you help | Does the ticket | Suggest, catch misses. Do not drive |
| 3 You do, I help | Helps on request | Does the ticket. Stop for help |
| 4 You do, I cheer | Watches | Does every beat. Human does not drive |

- One ticket type per session: UI/frontend, backend, BFF, database. Types verify on different paths
- Untrained type: stay on step 1 or 2 until the human names 3 or 4
- Step 4 is trained: AI runs the change; human watches
- Verify first after the local edit, and first after deploy ([verify-change](../development/build/verify-change/SKILL.md), [monitor](../development/ship/monitor/SKILL.md))
- Team workflow lives in the consuming repo's AI files. Never commit recordings, transcripts, or employer steps to a public pack
