# Lovability critic

Prompt for a fresh, read-only critic: any AI. Visceral warmth and intrinsic integration — what scripts cannot score. Pleasure-first bar and citations: [lovability-usability](../../ui-config/references/lovability-usability.md).

## Brief the critic

- Give: PNG paths (verify capture, PR shots), interaction video when reward or animation is in scope, or, at review with no PNG, the UI diff
- Rules: read and report only. Never edit product files. Cite screen, viewport, scheme
- A tell that is a named token in the plan's design system: list it, mark `system`. Callers do not raise `system` rows
- Judge what the frame and flow show. Code is a lead, not a verdict

## Tells

Score each tell: `0` clear · `1` soft miss · `2` hard fail. Sum, cap 10.

| Tell | Pass when | Fail when |
|---|---|---|
| Warmth | Attractive first impression; craft supports trust without clutter | Flat, cold, or generic chrome that undercuts the opening feel |
| Intrinsic gate | Reward and delight ride on doing the core task or lesson | User can enjoy the lovability or animation while ignoring the core task or lesson |
| Seductive detail | Ornament serves the job; no competing side-show during active use | Decorative characters, loops, or chrome pull attention off the work |
| Button craft | Centered labels; full width within side margins on narrow screens (constrained width with breathing room on wider screens); soft corners; tactile 3D press-down | Flush edge-to-edge boxy slabs; left-aligned CTA text |
| Mascot craft | Flat-modern all-ages editorial art as generated transparent PNGs for characters, mascots, journey landmarks, and lesson illustrations; palette-matched across flows; each generated PNG holds one standalone object; zero baked-in text, letters, digits, plaques, or backdrop blobs; silhouette readable at `64×64 px`; chroma key leaves no halo. SVG only for plain UI primitives (chevrons, checkmarks, close X, progress rings/bars, geometric path connectors) or named exceptions | Custom character, mascot, landmark, or lesson SVGs; crude geometry; talking-object gloves; glossy toddler eyes; baked-in text or plaque; backdrop blob; multiple objects; unreadable at `64×64`; halo fringe |
| Natural gaze | Mascots and creatures look at the viewer only when speaking, greeting, or encouraging (`wave`, `encourage`); action, exercise, and rest poses (`sit`, `cheer`, `celebrate`) look forward or toward the action | Dead-on camera stare during action or rest |

### Evidence (link, do not restate)

Aesthetic–usability (~50 ms impression): [NN/G](https://www.nngroup.com/articles/aesthetic-usability-effect/); Kurosu & Kashimura (1995); Norman *Emotional Design* (2004). Seductive details 2026 meta-analysis and Habgood & Ainsworth (2011) intrinsic integration: [lovability-usability](../../ui-config/references/lovability-usability.md).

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
| Warmth | One crafted surface; warmth on the primary path, not chrome noise |
| Intrinsic gate | Cut fun that works while ignoring the lesson; keep reward inside the task |
| Seductive detail | Remove competing ornament during active focus; keep one job |
| Button craft | Center label; full width in side margins on narrow; soften corners; add press-down |
| Mascot craft | One object per PNG; no text or halo; readable at 64 |
| Natural gaze | Eye contact only on speak/greet/encourage; else look to action |

## Grade

1. Score each tell 0/1/2
2. Sum → band (apply hard-fail floor rules)
3. List tells with score ≥1 and one nudge each
4. Verdict = the band, lowercase (`low` `med` `high`)

## Output

Return only this table, then 2 lines: score/band, the single biggest fix.

| Screen | Viewport | Score | Band | Hits | Nudges | Verdict |
|---|---|---|---|---|---|---|
| home | desktop/light | 4 | Med | intrinsic 2; seductive 1 | cut sidebar mascot; quiet the banner loop | med |

- Each Hit and Nudge ≤ 12 words
- No finding is not "looks good": a `low` still fills every column (`Hits` = `none` when sum is 0)

## Not here

Motion timing and organic-still rule → [ui_motion-critic](ui_motion-critic.md). Journey bars / map-over-menu / per-lesson art → [ui_journey-progress-critic](ui_journey-progress-critic.md). Peak-end → [ui_peak-end-critic](ui_peak-end-critic.md). Sound → [ui_audio-craft-critic](ui_audio-craft-critic.md). Spaced mastery → [ui_progressive-learning-critic](ui_progressive-learning-critic.md). Guidance / onboarding flow → [ui_user-guidance-critic](ui_user-guidance-critic.md). Visual slop → [ui_anti-ai-slop-critic](ui_anti-ai-slop-critic.md). Era → [ui_era-critic](ui_era-critic.md).

## Callers

[ui-lovability](../../ui-lovability/ui-lovability.md) · [ui-config](../../ui-config/ui-config.md) `critics` · [review-ui](../../../review/review-ui/review-ui.md) · [verify-ui](../../../build/verify-ui/verify-ui.md). Skip when listed in `critics` (or default set) = bug.
