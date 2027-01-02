---
name: ui
description: Build or change a screen so a person can finish one job and the screen looks considered. Use when adding or changing UI, polishing a page, or when the user says /ui, beautiful, lovable, or build this screen. Hands the path to ui-interaction and ui-craft.
argument-hint: "[screen or component]"
---

# UI

A person can finish one job. The screen looks considered.

Two systems ([ui-lists](references/ui-lists.md); owner [ui-design](../../plan/ui-design/ui-design.md)): branding (`.ai/ui/branding.json`) is look and feel; the design system (`.ai/ui/design-systems.json` + [design-system-rule](../../plan/ui-design/references/design-system-rule.md)) is the blocks and tokens that achieve it.

## When

- A screen, component, or flow is added or changed
- Polish, "beautiful", "lovable", `/ui`
- A read-only pass is [review-ui](../../review/review-ui/review-ui.md)

## Order

1. **Resolve brand and design system.** The plan's **Design** section wins; none → [ui-design](../../plan/ui-design/ui-design.md) `quick` first. Then per [ui-lists](references/ui-lists.md): look from `.ai/ui/branding.json`, build from `.ai/ui/design-systems.json`. First entry that answers wins; note `source: <name>`. Lists present: run `scripts/check-ui-lists.mjs`; exit 1 → fix the list first
2. **Load nearest [ui-config](../ui-config/ui-config.md).** `.ai/ui/config.json` from the app path up; app overrides repo root. Present: validate; compose from its tokens, chrome, avoid
3. **Read the project.** Primitives, tokens, theme. A path-scoped design-system rule present: follow it; existing components before new ones. Repo has a design system and no rule: hand off to [ui-design](../../plan/ui-design/ui-design.md) step 3 ([template](../../plan/ui-design/references/design-system-rule.md)). Name two or three similar pieces and compose from them. Pages use design-system blocks and tokens only; a missing block goes into the design system first; the second copy of a block becomes a shared primitive
4. **[Interaction](../ui-interaction/ui-interaction.md).** Job, primary action, feedback, errors, states, access
5. **[Craft](../ui-craft/ui-craft.md).** Hierarchy, space, type, color, motion
6. **Fidelity.** A frame is pixel authority only when the plan marks it `exact` ([figma-fidelity](references/figma-fidelity.md)). `partial` and `reference` do not override the project system
7. **Proof.** Motion that travels gets a short recording ([verify-change](../../build/verify-change/verify-change.md))

## Usability

- Known records → searchable combobox over `{value, label}`. Never free text for a known set
- Never show raw foreign keys, enum constants, or ISO timestamps. One shared helper maps each enum to a human label and badge tone; dates use locale formatting
- Errors say what is wrong and how to fix it. A bare field name is not an error
- Form endpoints content-negotiate every error path (validation and outer catch). Test an HTML form POST and a JSON POST on each path — browsers otherwise show raw JSON
- Client and server both validate

## Enforcement

| Layer | Rule |
|---|---|
| Lint | `shared/check-design-tokens.sh` flags raw hex/rgb/hsl and ad-hoc inline styles outside configured design-system paths. App repos only ([run-modes](../../../shared/run-modes.md) app detection / [stack-paths](../../../shared/stack-paths.md) `designSystemPathGlobs`; optional `.ai/design-system.json` `paths` / `exempt`). Libraries exempt |
| Gallery | One page shows every block in every state |
| Review | [review-ui](../../review/review-ui/review-ui.md) requires design-system parts only |
| Journey | Naive-user checks: a browser driver uses visible labels, roles, and placeholders only (never ids or store knowledge); records video and screenshots; tries bad input; catches free-text foreign keys, bare error codes, terminology leaks, and detached checkboxes. Command: `run/journeys` (boots `dev-mock`). Scale by [tier-depth](../../../shared/tier-depth.md); [verify-ui](../../build/verify-ui/verify-ui.md) owns the gate |
| Terms | Per-app source-scan test fails when a configured internal schema term leaks into user-facing copy or errors. App owns the term list; not a pack-wide check |

Matching a rendered original: [match-legacy-ui](../../plan/ui-design/references/match-legacy-ui.md). Page templates sit on the blocks when the app keeps a pattern catalog.

## Screen note

End the reply with every line filled.

```
Job:
Primary:
States:
Motion:
Refused:
Primitives:
Sources:
```

## Sources

The resolved list entries, then project tokens and components, win when they conflict with the defaults below. The defaults are the public bars, plus a motion budget taken from a production gallery (shipped motion kept, rejected motion written down) and stated here without that product's names.

| Bar | From |
|---|---|
| Status, real-world words, undo and a clear exit, consistency, prevention, recognition, shortcuts, only what the job needs, errors a person can fix, help beside the task | [Nielsen, 10 heuristics](https://www.nngroup.com/articles/ten-usability-heuristics/) |
| Familiar patterns, large close targets, fewer choices, chunking, reply under 400 ms, the peak and the ending, beauty felt as usability, complexity kept in the system, accept messy input, one thing that stands out, grouping | [Laws of UX](https://lawsofux.com/) |
| One primary verb in sentence case, warning style only for serious irreversible harm plus a confirm, keep answers, error summary and the same words beside the field, focus on the summary | [GOV.UK button](https://design-system.service.gov.uk/components/button/), [error summary](https://design-system.service.gov.uk/components/error-summary/), [validation](https://design-system.service.gov.uk/patterns/validation/) |
| Text contrast 4.5 to 1. Large text, and the mark that identifies a control, 3 to 1 | [WCAG contrast](https://www.w3.org/WAI/WCAG22/Understanding/contrast-minimum), [non-text contrast](https://www.w3.org/WAI/WCAG22/Understanding/non-text-contrast) |
| Hit area at least 44 pt, and a press state on every custom control | [Apple HIG, buttons](https://developer.apple.com/design/human-interface-guidelines/buttons) |
| Hit area at least 48 dp, with space between targets | [Android touch targets](https://support.google.com/accessibility/android/answer/7101858) |
| Hierarchy, a spacing scale, quiet chrome, few borders, one overhead light | [Refactoring UI](https://www.refactoringui.com/), Wathan and Schoger |
| Affordance, signifier, mapping, feedback, constraint | Don Norman, The Design of Everyday Things |
| Concentric radii, named transition properties, tabular numerals, semantic color naming, focus-visible, input types, outcome-named confirm buttons | [interfaces.dev cheat sheet](https://interfaces.dev/magazine/issues/cheat-sheet), detail in [interface-cheatsheet](references/interface-cheatsheet.md) |
