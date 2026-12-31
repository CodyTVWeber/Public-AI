# Lovability critic

Prompt for a fresh, read-only critic: any AI. Visceral warmth and intrinsic integration — what scripts cannot score. Pleasure-first bar and citations: [lovability-usability](../../ui-config/references/lovability-usability.md).

Shared rules: [ui_critic-rules](ui_critic-rules.md).

## Brief the critic

- Give: PNG paths (verify capture, PR shots), interaction video when reward or animation is in scope, or, at review with no PNG, the UI diff

## Tells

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

## Nudges

| Tell | Nudge |
|---|---|
| Warmth | One crafted surface; warmth on the primary path, not chrome noise |
| Intrinsic gate | Cut fun that works while ignoring the lesson; keep reward inside the task |
| Seductive detail | Remove competing ornament during active focus; keep one job |
| Button craft | Center label; full width in side margins on narrow; soften corners; add press-down |
| Mascot craft | One object per PNG; no text or halo; readable at 64 |
| Natural gaze | Eye contact only on speak/greet/encourage; else look to action |

## Not here

Motion timing and organic-still rule → [ui_motion-critic](ui_motion-critic.md). Journey bars / map-over-menu / per-lesson art → [ui_journey-progress-critic](ui_journey-progress-critic.md). Peak-end → [ui_peak-end-critic](ui_peak-end-critic.md). Sound → [ui_audio-craft-critic](ui_audio-craft-critic.md). Spaced mastery → [ui_progressive-learning-critic](ui_progressive-learning-critic.md). Guidance / onboarding flow → [ui_user-guidance-critic](ui_user-guidance-critic.md). Visual slop → [ui_anti-ai-slop-critic](ui_anti-ai-slop-critic.md). Era → [ui_era-critic](ui_era-critic.md).
