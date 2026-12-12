---
name: presentation
description: Build a polished single-file HTML slide deck that opens problem → proof → solution, shows the high level before detail, and backs every claim with verified data. Pure CSS/SVG, one theme block to rebrand. Use when asked for a presentation, deck, slides, or a talk.
argument-hint: "[topic or path to notes]"
---

# Presentation

Single-file HTML deck from [template.html](template.html). Pure CSS and SVG, no assets. Footer Previous/Next buttons or `←` `→` navigate; never click-to-advance on slides. `N` speaker notes · `F` fullscreen · `#n` deep link.

## Rules

| # | Rule | How |
|---|---|---|
| 1 | **Few words** | One idea per slide. Headline: the deck-lint word cap ([components](references/components.md)). Card text ≤ 1 line. Rest → `data-notes` |
| 2 | **Problem → proof → solution** | Slides 2, 3, 4. Proof is data, on a `dark` slide |
| 3 | **High level before detail** | Overview or timeline pair (today → goal) right after the solution |
| 4 | **Sections** | Big topic shift = `section` divider, then its detail slides |
| 5 | **Data proves the point** | Measurable claims: [data](references/data.md). Never invent numbers |
| 6 | **Delegated numbers are leads** | Re-derive before the slide: [data](references/data.md) |
| 7 | **One focal point, one accent** | Color meaning: [theme](references/theme.md) |
| 8 | **Audience gain** | Who gains, and what they do after: [critic](references/critic.md) |

## Story skeleton

| Slide | Type | Content |
|---|---|---|
| 1 | `hero` | Title + promise |
| 2 | light | **Problem**: numbered `points` |
| 3 | `dark` | **Proof**: comparison table, source line, caveats in notes |
| 4 | light | **Solution**: today vs goal (`compare`) |
| 5-6 | light | Timeline pair: `track today` → `track goal`, same layout |
| per section | `section` → light ×n | Divider, then detail: cards + flow strip + data strip |
| last | `hero` | Decision or ask |

## Workflow

1. **Outline first.** Slide headlines only, in skeleton order. Confirm with the user before building
2. **Scaffold.** Output dir is the user's choice; default `./presentations/<deck>/`. `mkdir -p <dir>/data`, copy `template.html` → `<dir>/<deck>.html`, delete unused sample slides, set title and footer
3. **Build** from [components](references/components.md). Rebrand via [theme](references/theme.md), `.ai/ui/branding.json` first
4. **Data** per [data](references/data.md). Save query script and aggregated results (no personal names) in `<dir>/data/`
5. **Critique.**
   - `bash scripts/shot.sh -o <shots-dir> <deck>.html`: PNG per slide at the script's default size. Read each; fix overflow, wrapped flows, crowded tables
   - `node scripts/deck-critic.mjs <deck>.html`: duplicates, multi-step headlines, undrawn loops, non-outcome proof, thin sections, story order, maintainer terms. Heuristic; wrong finding → `data-critic-ok="rule"` on that slide
   - Spawn a fresh read-only agent with [critic](references/critic.md), deck + PNGs. It returns one row per slide (keep, merge, cut, split, redraw, needs-evidence, reframe) and never edits
   - Apply cut → merge → split → redraw; rebuild; rerun until no unexplained finding
6. **Check.** `node scripts/deck-lint.mjs <deck>.html`: leftover `[tokens]`, long headlines, missing notes or sources, broken nav. Fix; rerun to exit 0. Reshoot after layout fixes
7. **Ship.** Commit the deck and `data/`; never the screenshots

## Don'ts

- Paragraphs on slides; one point on two slides; maintainer-view slides ([critic](references/critic.md))
- Numbers from memory or an unverified source ([data](references/data.md))

## Self-check

- [ ] Every number follows [data](references/data.md)
- [ ] Every slide: who gains, what the viewer does after ([critic](references/critic.md))
- [ ] Critic table applied; `deck-lint.mjs` exits 0; every PNG read, none overflows
