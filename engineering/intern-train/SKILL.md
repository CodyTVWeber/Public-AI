---
name: intern-train
description: >
  Train the AI like an intern in four steps: I do you watch; I do you help;
  you do I help; you do I cheer. Use when the user trains the AI, names intern
  steps, or gives a narrated workflow recording.
argument-hint: "[step=1|2|3|4] [type=ui|backend|bff|database] [recording=path]"
---

# Intern train

Floor: [intern-train](../../shared/intern-train.md). Human names the step; else infer: recording and no ticket → 1; human drives → 2; AI drives with help → 3; AI drives, human watches → 4. Teach the human → [teaching-mode](../../shared/conversation/teaching-mode.md).

## Types

One type per session. Verify first locally after the edit, and first after deploy.

| Type | Local | Post-deploy |
|---|---|---|
| UI / frontend | [verify-ui](../../development/build/verify-ui/SKILL.md) | [monitor-ui](../../development/ship/monitor-ui/SKILL.md) |
| backend | [verify-change](../../development/build/verify-change/SKILL.md) (`noted`) | [monitor](../../development/ship/monitor/SKILL.md) (`noted`) |
| BFF | [verify-change](../../development/build/verify-change/SKILL.md) (`noted`) | [monitor](../../development/ship/monitor/SKILL.md) (`noted`) |
| database | [verify-database](../../development/build/verify-database/SKILL.md) | [monitor-database](../../development/ship/monitor-database/SKILL.md) |

Missing type → ask once.

## Step 1 — I do, you watch

Human records a narrated screen of one ticket, that type, end to end. Beats that must appear (order in the recording wins): pick up ticket · run locally · change · verify · tests · open MR · review · deploy · watch CI/CD · merge · verify in prod.

1. Transcribe locally ([process-recording](../../writing/process-recording/SKILL.md)). Do not file tasks from a training recording
2. Extract the team's beats, commands, and verify path for this type
3. Write that workflow into the **consuming** repo's AI files. Never commit the recording, transcript, or employer steps to a public pack
4. No product edits this session

## Step 2 — I do, you help

Human does the ticket. AI: watch, suggest, catch skipped verify. Do not push, merge, or edit unless asked.

## Step 3 — You do, I help

AI does the ticket on this type's path ([change-pipeline](../../shared/change-pipeline.md)). Verify first locally and first after deploy. Stop and ask on a miss. Human may take a beat.

## Step 4 — You do, I cheer

Trained for this type. AI does every beat. Human watches. Same verify-first rule. Do not drop a beat the recording taught.

## Never

- Mix types in one session
- Skip verify to write tests, open an MR, or watch dashboards
- Drive on step 1 or 2
- Commit recordings or transcripts
