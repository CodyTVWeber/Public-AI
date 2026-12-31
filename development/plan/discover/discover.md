---
name: discover
description: Continuous discovery before align, from Continuous Discovery Habits (Teresa Torres). Outcome, opportunity solution tree, assumption tests, then one chosen bet and draft cards. `discover quick` is the short path for people new to it (recording, two-way voice, or typed). Use for "discover", /discover, "what should we build", a fuzzy outcome, or the CDH funnel of the board.
argument-hint: "[quick] [topic=<slug>] [outcome, notes, or path]"
---

# Discover

Find the bet worth a card. Upstream of [`request`](../../request/request.md). Ends at a human yes; draft cards become admitted signals on `.ai/intake/signals.jsonl`. Full chain starts at `request`.

`discover quick` (new to this, or no outcome yet) → [references/quick.md](references/quick.md): recording, two-way voice, or typed. Everything below is the full path.

## Output

`docs/align/<topic>/bet.md` from [assets/templates/bet.md](assets/templates/bet.md). Same topic dir as `align`. Never committed; transcripts and interview notes stay beside it.

## Steps

1. **Outcome.** One product outcome: metric, direction, target, by when. An output (a feature) is not an outcome; ask what it should change. None → offer `discover quick`, **end the turn**
2. **Evidence.** Interviews, recordings ([`process-recording`](../../../writing/process-recording/SKILL.md)), support tickets, `monitor` reports, files the human names. Read them. No evidence → ask for one interview or story, **end the turn**
3. **Opportunity solution tree.** Opportunities are customer needs, pains, or desires heard in the evidence, never solutions. Each row cites its source. Nest children under parents. Pick one target opportunity with the human: reach, pain, fit with the outcome
4. **Solutions.** At least 3 for the target opportunity, compared per [options-weighing](../../../shared/options-weighing.md); run [`propose`](../propose/propose.md) for the pick. Never one idea dressed as a choice
5. **Assumption tests.** Per top solution: desirability, viability, feasibility, usability, ethics. Riskiest first (least evidence, most impact). Smallest test that could fail; `Pass when` written before it runs. Usability on a UI bet → a [ui-design](../ui-design/ui-design.md) prototype. Record each result
6. **Bet.** One solution, why, the tests behind it, `Kill if`. Draft cards: one per thin slice of the bet
7. **Read back.** ≤ 10 lines: outcome, target opportunity, bet, kill line, cards. Explicit yes. **End the turn.** Yes → `Confirmed by:`. Else back to the step the reply changes
8. **Validate and emit.** `scripts/check-bet.sh docs/align/<topic>/bet.md` exits 0. `scripts/emit-cards.mjs docs/align/<topic>/bet.md` appends one signal per Draft card to `.ai/intake/signals.jsonl`. Stop. [`request`](../../request/request.md) reads the queue. `align` links `bet.md`; it never copies it

## Rules

- Human names the outcome. Do not invent evidence; unheard needs are `Assumption:` rows
- A test round is a loop: at most 3 rounds per session (`rounds=`), per [loop-limits](../../../shared/loop-limits.md). At the cap: stop, report the open tests
- No card is created without the explicit yes. A cloud or background host prints the draft and stops
- Transcripts, notes, and `bet.md` stay uncommitted

## Scripts

| Script | Use |
|---|---|
| `scripts/check-bet.sh <bet.md>` | Sections, ids, ≥ 3 solutions (full) or ≥ 1 (quick), a test with `Pass when`, `Bet:`, `Confirmed by:`; JSON `{ok, mode, errors[]}`; exit 0, 1, 2 |
| `scripts/emit-cards.mjs <bet.md> [--root DIR]` | Confirmed Draft cards → admitted `discover` signals on `.ai/intake/signals.jsonl`; stdout one JSON per card; exit 0, 1, 2 |
| `scripts/voice-replay.sh <session.json>` | Mode B turn shape: exit 1 on a turn over ~12 words, more than one ask, or a re-asked slot ([quick](references/quick.md#b-two-way-voice)) |
## Related

- [`scout`](../../../understand/scout/SKILL.md): parallel search when the evidence is scattered across repos or pages
- [`align`](../align/align.md) reads the bet through its `Outcome:` line
