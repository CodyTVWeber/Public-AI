---
name: presentation
description: Build a polished single-file HTML slide deck that opens problem → proof → solution, shows the high level before detail, and backs every claim with verified data. Pure CSS/SVG, one theme block to rebrand. Use when asked for a presentation, deck, slides, or a talk.
argument-hint: "[topic or path to notes]"
---

# Presentation

Single-file HTML deck from [template.html](template.html). Pure CSS and SVG, no assets. Keys: `←` `→` navigate · `N` speaker notes · `F` fullscreen · `#n` deep link.

## Rules

| # | Rule | How |
|---|---|---|
| 1 | **Few words** | One idea per slide. Headline ≤ 8 words. Card text ≤ 1 line. Rest → `data-notes` |
| 2 | **Problem → proof → solution** | Slides 2, 3, 4. Proof is data, on a `dark` slide |
| 3 | **High level before detail** | Overview or timeline pair (today → goal) right after the solution |
| 4 | **Sections** | Big topic shift = `section` divider, then its detail slides |
| 5 | **Data proves the point** | Every measurable claim gets a table or data strip plus a source line. No data → `.placeholder` or "illustrative". Never invent numbers |
| 6 | **Delegated numbers are leads** | Any number from a subagent, tool, or model: re-derive before it goes on a slide ([data](references/data.md)) |
| 7 | **One focal point, one accent** | Color carries meaning: accent = goal, warm = today or human, bad = risk |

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
5. **Check.** Run both; fix findings; rerun until clean
   - `node scripts/deck-lint.mjs <deck>.html`: leftover `[tokens]`, long headlines, missing notes or sources, broken nav. Exit 0
   - `bash scripts/shot.sh -o <shots-dir> <deck>.html`: PNG per slide at 1600x900. Read each; fix overflow, wrapped flows, crowded tables
6. **Ship.** Commit the deck and `data/`; never the screenshots

## Don'ts

- Paragraphs on slides; one point on two slides
- Numbers from memory, vendor blogs, or unverified delegated output
- Counts across teams or systems without a size or definition caveat
- Fabricated stats on the proof slide

## Self-check

- [ ] Slides 2-4 are problem, proof, solution
- [ ] Every number has a source line or "illustrative"
- [ ] `deck-lint.mjs` exits 0; every PNG read, none overflows
- [ ] Notes carry what the slide leaves out
