# Triage

Owned by [`request`](../request.md): messy sources and admitted signals in; ranked cards out. One human yes covers ranking and the create path for each confirmed card. Then align.

## Output

`docs/align/<topic>/triage.md` from [assets/templates/triage.md](../assets/templates/triage.md). Never committed.

## Sources

| Source | How |
|---|---|
| Admitted signals | `scripts/read-signals.mjs` → `.ai/intake/signals.jsonl` (empty when missing). One card per unread signal; `kind` → Class; title stays the title |
| Pasted text, file path, `monitor` final report | Read as given |
| [`discover`](../../plan/discover/discover.md) `bet.md` | Its Draft cards |

Nothing readable and queue empty → ask for one source, **end the turn**

## Steps

1. **Gather.** Read every source above. Never invent a need; an unstated one is an `Assumption:` line under the table
2. **Draft cards.** One outcome per card, in the human's words (or the signal title)
3. **Dedupe.** Tracker from [`detect-tracker.sh`](../scripts/detect-tracker.sh); search open items by title words, plus `docs/align/*/alignment.md` `Request:` lines. A match → `Duplicate of` holds its key, rank `-`
4. **Classify.** `bug`, `feature`, `chore`, `security`, or `debt`
5. **Rank.** Impact and urgency (high, medium, low), effort (s, m, l). Cost of delay first: high urgency × high impact, then smallest effort. Ranks 1..n, no ties
6. **Validate shape.** `scripts/check-triage.sh docs/align/<topic>/triage.md` may still fail on `Confirmed by:` until the yes; other errors stop here
7. **One read-back.** ≤ 10 lines: ranked titles, duplicates and where they fold in, plus the draft for the next create (rank 1). Explicit yes. **End the turn.** Yes → `Confirmed by:`, then `check-triage.sh` exits 0. Else back to the step the reply changes
8. **Create, per yes card, in rank order.** Scratch `brief.md` in `docs/align/<card>/` from the card; run the create path in [`request`](../request.md). Class `bug` → [`align`](../../plan/align/align.md) fills `bug.md` per [bug-repro](../../../shared/bug-repro.md). Duplicate → offer a comment on the match; never a second request

## Rules

- No request and no comment without the explicit yes. A cloud or background host prints the draft and stops
- Read-back is a loop: at most 3 rounds (`rounds=`) per batch ([loop-limits](../../../shared/loop-limits.md)), then stop and report the open cards
- Source text, reports, signals queue, and `triage.md` stay uncommitted
