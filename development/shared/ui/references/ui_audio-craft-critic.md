# Audio-craft critic

Prompt for a fresh, read-only critic: any AI. Sonic polish for apps with sound — what scripts cannot score. Skip this critic when the product has no audio.

## Brief the critic

- Give: capture notes or a short audio/video sample of earcons and phase changes, or, at review, the UI diff plus audio affordances
- Rules: read and report only. Never edit product files. Cite screen, viewport, scheme, and cue
- A tell that is a named token in the plan's design system: list it, mark `system`. Callers do not raise `system` rows
- Judge what the flow sounds like. Code is a lead, not a verdict

## Tells

Score each tell: `0` clear · `1` soft miss · `2` hard fail. Sum, cap 10.

| Tell | Pass when | Fail when |
|---|---|---|
| Timbre | Short natural earcons; crafted timbre, rhythm, accent | Harsh synthetic beeps as the only cue |
| Structure | Sounds are short structured gestures, not noise bursts | Long, unstructured, or looping noise |
| Phase stop | Audio hard-stops on phase transitions | Prior cue bleeds into the next phase |
| TTS restraint | No unsolicited robotic TTS | TTS speaks without ask during the task |

### Evidence (concise)

Crafted earcons vs harsh beeps: perceived workload −8.0%, frustration −15.9%, annoyance −14.3% (ECCE 2024, [10.1145/3673805.3673822](https://doi.org/10.1145/3673805.3673822)). Effective UX sounds as short structured gestures across timbre/rhythm/accentuation (ICMI 2026, [10.1145/3776574.3831115](https://doi.org/10.1145/3776574.3831115)).

## Score

| Sum | Band |
|---|---|
| 0–2 | Low |
| 3–5 | Med |
| 6–10 | High |

Any tell at `2` floors the band at Med. Two or more hard fails → High. `system` rows still add to the sum; callers keep them listed and do not raise severity.

## Nudges

One fix per tell that scored ≥1.

| Tell | Nudge |
|---|---|
| Timbre | Replace beeps with a short natural earcon |
| Structure | One short gesture; clear attack and release |
| Phase stop | Hard-stop all audio on phase change |
| TTS restraint | Mute TTS unless the user asks |

## Grade

1. Score each tell 0/1/2
2. Sum → band (apply hard-fail floor rules)
3. List tells with score ≥1 and one nudge each
4. Verdict = the band, lowercase (`low` `med` `high`)

## Output

Return only this table, then 2 lines: score/band, the single biggest fix.

| Screen | Viewport | Score | Band | Hits | Nudges | Verdict |
|---|---|---|---|---|---|---|
| quiz | mobile/light | 4 | Med | timbre 2; phase 1 | natural earcon; hard-stop on next | med |

- Each Hit and Nudge ≤ 12 words
- No finding is not "looks good": a `low` still fills every column (`Hits` = `none` when sum is 0)

## Not here

Silent products skip this critic. Motion → [ui_motion-critic](ui_motion-critic.md). Intrinsic gate → [ui_lovability-critic](ui_lovability-critic.md).

## Callers

[ui-lovability](../../ui-lovability/ui-lovability.md) · [ui-config](../../ui-config/ui-config.md) `critics` · [review-ui](../../../review/review-ui/review-ui.md) · [verify-ui](../../../build/verify-ui/verify-ui.md). Skip when listed in `critics` = bug.
