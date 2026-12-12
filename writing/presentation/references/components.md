# Components

All live in [template.html](../template.html). Copy the block, fill the `[brackets]`.

| Component | Markup | Use for |
|---|---|---|
| Title / close | `section.slide.hero` | First and last slide. `p.eyebrow` + `h1` or `h2` |
| Section divider | `section.slide.section` | Big topic shift. Ghost number is automatic (CSS counter) |
| Proof | `section.slide.dark` + `.table-wrap > table` | Data that proves the problem |
| Content | `section.slide` | Everything else |
| Numbered points | `.points > .point > p` | Problem, asks, 3 key ideas. Badge number is automatic |
| Today vs goal | `.compare > .card ×2` | Solution, before/after. First card quiet, second featured |
| Cards | `.grid` (3) · `.grid.two` · `.grid.four` `> .card` | Detail facts. `.warm` = warm title, `.bad` = red |
| Flow strip | `.loop > .box` + `span.arrow` | One-way process. `.box.warm` = contrast step |
| Loop (cycle) | `.cycle > .loop` + `.back > span` | Any step that repeats (review → fix → recheck). Return arrow under the strip; plain `.loop` is one-way |
| Timeline pair | `.track.today` then `.track.goal` `> .stop` | High-level end to end. `style="--n:5"` sets stop count |
| Stop parts | `em` owner · `i` number · `span` stage · `u` tag | Per stage |
| Stop tags | `u.strong` filled · `u` tint · `u.warm` · `u.maybe` dashed | Opportunity per stage |
| Stop state | `.stop.pin` ring (focal point) · `.stop.warm` warm dot (goal track) | Draw the eye to one or two stops |
| Data strip | `.data > .datum` + `p.src` | Prove a detail slide's point |
| Stat callout | `.stat > .stat-circle > b + span` | One headline number in a brush ring |
| Screenshot | `.mock > img` | UI demos, validation screenshots (browser frame in CSS) |
| Placeholder | `.placeholder` | Data not yet available |
| Highlight | `<mark>` | One phrase per slide, in a headline or `.big` line |
| Utilities | `.big` `.dim` `.accent` `.warm` `.bad` `.center` `.eyebrow` `.src` | Type and tone |

## Slide tone

- Light is the default; `dark`, `hero`, `section` are dark and re-map `--ink`, `--accent`, `--panel`, `--line` ([theme](theme.md))
- Footer and progress bar follow the active slide's tone automatically
- Footer holds `#prev` and `#next` buttons (`aria-label`, ≥44px, disabled at ends); never bind click on the slide or document

## Layout limits

Canvas is the default window of [shot.sh](../scripts/shot.sh).

| Part | Limit |
|---|---|
| Headline | Word cap in [deck-lint.mjs](../scripts/deck-lint.mjs) |
| Flow strip | ≤ 5 boxes, ≤ 3 words each, or it wraps |
| Table | ≤ 8 rows |
| Grid | ≤ 6 cards. Cards + flow + data strip on one slide is the max |
| Timeline | ≤ 7 stops; labels ≤ 2 words |
| Data strip | ≤ 4 datums |
| Points | 3 (or 2 or 4); one line each |

## Notes

- `data-notes="..."` on each `section.slide`; shown with `N`
- Put sources, caveats, queries, denominators, and the spoken script there, never on the slide
