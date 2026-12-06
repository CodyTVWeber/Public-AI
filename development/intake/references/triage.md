# Triage

Human-source path of [`intake`](../SKILL.md): any text, file, `monitor` final report, or [`discover`](../../plan/discover/discover.md) draft cards in; tickets on the board out. Ends at [`ticket`](../../plan/ticket/ticket.md), the commitment point.

## Output

`docs/align/<topic>/triage.md` from [assets/templates/triage.md](../assets/templates/triage.md). Never committed.

## Steps

1. **Read the source.** Pasted text, a path, a `monitor` report (`degraded` findings and new errors), or a `bet.md` (its Draft cards). Nothing readable → ask for one, **end the turn**
2. **Draft cards.** One outcome per card, in the human's words. Never invent a need; an unstated one is an `Assumption:` line under the table
3. **Dedupe.** Tracker from [`detect-tracker.sh`](../../plan/ticket/scripts/detect-tracker.sh); search open items by title words, plus `docs/align/*/alignment.md` `Ticket:` lines. A match → `Duplicate of` holds its key, rank `-`
4. **Classify.** `bug`, `feature`, `chore`, `security`, or `debt`
5. **Rank.** Impact and urgency (high, medium, low), effort (s, m, l). Cost of delay first: high urgency × high impact, then smallest effort. Ranks 1..n, no ties
6. **Read back.** ≤ 10 lines: ranked titles, duplicates and where they fold in. Explicit yes. **End the turn.** Yes → `Confirmed by:`. Else back to the step the reply changes
7. **Validate.** `scripts/check-triage.sh docs/align/<topic>/triage.md` exits 0
8. **Hand off, per yes card, in rank order.** Clear card → `docs/align/<card>/` via align `new-doc.sh alignment|spec`, filled from the card, `Aligned: yes`, the same `Confirmed by:`, then [`ticket`](../../plan/ticket/ticket.md). Class `bug` → also `new-doc.sh bug`, fill and recreate per [bug-repro](../../../shared/bug-repro.md) before ticket. Vague card (`assess.sh` `suggest_align`) → [`align`](../../plan/align/align.md). Duplicate → offer a comment on the match; never a second ticket

## Rules

- No ticket and no comment without the explicit yes. A cloud or background host prints the draft and stops
- Read-back is a loop: at most 3 rounds (`rounds=`) per batch ([loop-limits](../../../shared/loop-limits.md)), then stop and report the open cards
- Source text, reports, and `triage.md` stay uncommitted
