# presentation

Polished single-file HTML decks that lead with problem, proof, solution and back every claim with data. Pure CSS and SVG; one theme block to rebrand.

## Install

### Claude Code

```bash
cp <path-to-this-repo>/skills/writing/presentation/presentation.md ~/.claude/commands/presentation.md
```

### Other agents

```bash
ln -sfn <path-to-this-repo>/skills/writing/presentation ~/.agents/skills/presentation
```

## Invoke

- `/presentation`
- "Make a deck about ..."
- "Slides for a talk on ..."

## Files

| File | Role |
|---|---|
| `presentation.md` (`SKILL.md` links to it) | Agent instructions |
| `template.html` | Deck starter: every component, theme block, nav script |
| `references/components.md` | Markup per component, layout limits |
| `references/data.md` | Source trust ladder, comparison rules |
| `references/theme.md` | Tokens, rebranding, accents, motion |
| `references/critic.md` | Prompt for a fresh read-only critic: per-slide verdict table (keep, merge, cut, split, redraw, needs-evidence, reframe) |
| `scripts/shot.sh [-o DIR] [-s WxH] DECK.html [SLIDE...]` | PNG per slide via headless Chrome, Chromium, Edge, or Brave; `CHROME` overrides; prints DIR |
| `scripts/deck-lint.mjs DECK.html` | JSON `[{slide, rule, text}]`; exit 0 clean, 1 findings, 2 usage |
| `scripts/deck-critic.mjs [--terms a,b] DECK.html` | Heuristic review warnings, same JSON and exit codes as the linter; `data-critic-ok="rule"` on a slide silences one |
| `scripts/deck-parse.mjs`, `scripts/deck-similar.mjs` | Slide parsing and similarity shared by lint and critic |
| `scripts/tests/*.test.mjs` | Node tests for the linter and critic |
