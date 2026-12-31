# discover quick

For people new to continuous discovery. Fill the [order sheet](../assets/order-sheet.md), then write `bet.md` with `Mode: quick-a|quick-b|quick-c`. Same read-back, same yes gate as the full path.

## Mode prompt

One line: "Recording (A), talk it through (B), or type it (C)?"

- A file or transcript was given → A. The host has no voice tool and no file was given → C, say so in one line
- Pick once; a mode switch mid-session keeps the filled slots

## A. Dream recording

- Input: audio or a transcript of one person describing the idea
- Transcribe with [`process-recording`](../../../../writing/process-recording/SKILL.md): a local tool or the host's own. Never upload to a service the human has not approved
- Extract outcome, users, opportunities, and draft cards into the order sheet
- Before the read-back, list assumptions and empty slots. A monologue cannot confirm itself: ask each gap as a mode C question

## B. Two-way voice

A salesperson taking an order: short, warm, fast. It must feel smooth.

| Area | Rule |
|---|---|
| Turn size | ≤ ~12 words per AI turn; one ask per turn; slowed speech rate; calm pacing |
| Turn speed | No tool calls or long reasoning between turns; only an order-sheet update |
| Moves | Repeat back, offer two options, confirm |
| Adapt | Never re-ask a filled slot. Barge-in allowed; the interruption counts as the answer |
| End | All slots full, or the human says "that's it". Time cap `max-time=` (default `20m`, [loop-limits](../../../../shared/loop-limits.md)) |
| Close | Chunked read-back; a yes per chunk |

- Voice tool: the host's own. It needs two capabilities: speak at a set rate, and listen with barge-in. This repo ships no voice code
- Host lacks either capability → one line, "no voice here", then offer A or C
- Log each turn to `<topic dir>/session.json` (shape: [sample-session.json](../assets/sample-session.json)). `scripts/voice-replay.sh` checks turn shape; ear-feel stays a manual check

## C. Typed

Three questions, one per turn:

1. What should change, and how would you measure it? (outcome)
2. Who struggles most with this today? (who, pain)
3. What is the smallest thing we could try first? (smallest test)

Fill the other slots from the answers. Ask one more question only for an empty `done-when`.

## All modes

1. Order sheet → `bet.md` per its last column. One opportunity (`O-1`), one solution (`S-1`), one test (`A-1`)
2. Read back: ≤ 10 lines (A, C) or chunked (B). Explicit yes. **End the turn.** Yes → `Confirmed by:`
3. `scripts/check-bet.sh <bet.md>` exits 0. `scripts/emit-cards.mjs <bet.md>` admits Draft cards onto `.ai/intake/signals.jsonl`. `request` reads the queue
4. Transcripts, `session.json`, and the order sheet stay in the uncommitted topic dir
