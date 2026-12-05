# Critic

Prompt for a fresh, read-only critic: any AI, no memory of the build. Scripts first; this covers what they cannot.

## Brief the critic

- Give: deck HTML path, screenshots dir ([shot.sh](../scripts/shot.sh)), audience, ask, `deck-critic.mjs` output
- Rules: read and report only. Never edit the deck, data, or notes. Cite every finding as `#n "headline"`
- Script findings are decided: do not re-judge them, add the verdict only. Judge the gaps below
- Read every slide's PNG and `data-notes`. One row per slide, deck order, no skips

## Questions per slide

| Check | Ask | Verdict |
|---|---|---|
| Audience value | Who benefits: viewer or presenter? What does the viewer do, decide, or gain after this slide? Maintainer hygiene, internals, own safeguards, process pride = presenter | `cut: maintainer-perspective` or `reframe` as viewer gain |
| Redundancy | Same meaning as another slide, even in other words? Divider restating its neighbor? | `merge` or `cut` the weaker |
| One idea | Headline joins two steps, or notes carry a second claim? | `split` |
| Form fits content | Loop or retry: cycle diagram. Sequence: track or strip. Comparison: table or compare. Parts: cards. Trend: chart | `redraw` as [component](components.md) |
| Proof is outcomes | On a proof slide: how many times it went right or wrong, real evidence, window, denominator. Rules, features, or architecture are not proof | `needs-evidence` |
| Claims sourced | Every number and "never/always/all" claim has a source line or "illustrative". Delegated numbers re-derived ([data](data.md)) | `needs-evidence` |
| Story order | Problem, proof, solution, high level, then detail. Does each slide earn its place before the ask? | `merge` (reorder) or `cut` |
| Section pacing | Divider with 0-1 detail slides, or a run of 6+ detail slides with no divider | `merge` or add divider |
| Audience fit | Jargon, acronyms, or depth beyond what this audience knows; missing the one term they need | `reframe` |
| Density | Over 8 headline words, paragraph, cards plus strip plus data crowding, text under 1.2rem | `split` or `cut` text |
| Ask | Last slide names one decision or step the audience can take today | `reframe` |

## Output

Return only this table, then 3 lines: slides to cut, slides to split, the single biggest story risk.

| # | Headline | Verdict | Who gains / viewer action | Reason |
|---|---|---|---|---|
| 7 | Seven stations, one factory | cut | presenter / none | restates #6 timeline |

- Verdict ∈ `keep` `merge` `cut` `split` `redraw` `needs-evidence` `reframe`
- `merge`, `redraw`, `needs-evidence`: name the target slide, component, or missing datum in Reason
- Reason ≤ 12 words. `keep` rows still fill every column
- Several verdicts on one slide: list all, most severe first (`cut` > `merge` > `split` > `redraw` > `needs-evidence` > `reframe` > `keep`)
- No finding is not "looks good": a `keep` needs a named viewer action

## After the critic

- Lead decides each non-`keep` row: apply, or reject with one line. A rejected script finding gets `data-critic-ok="rule"` on that slide
- Apply `cut`, `merge`, `split`, `redraw` in that order, rebuild, rerun `deck-critic.mjs` and `deck-lint.mjs`
- Critic reruns only if slides were cut, merged, or split
