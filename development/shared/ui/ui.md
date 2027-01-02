---
name: ui
description: Build or change a screen so a person can finish one job and the screen looks considered. Use when adding or changing UI, polishing a page, or when the user says /ui, beautiful, lovable, or build this screen. Hands the path to ui-interaction and ui-craft.
argument-hint: "[screen or component]"
---

# UI

A person can finish one job. The screen looks considered. Applies to any client: web, mobile, desktop, CLI.

Two systems ([ui-lists](references/ui-lists.md); owner [ui-design](../../plan/ui-design/ui-design.md)): branding (`.ai/ui/branding.json`) is look; the design system (`.ai/ui/design-systems.json` + [design-system-rule](../../plan/ui-design/references/design-system-rule.md)) is the blocks and tokens that achieve it.

## When

- A screen, component, or flow is added or changed
- Polish, "beautiful", "lovable", `/ui`
- A read-only pass is [review-ui](../../review/review-ui/review-ui.md)

## Order

1. **Resolve brand and design system.** The plan's **Design** section wins; none → [ui-design](../../plan/ui-design/ui-design.md) `quick` first. Then per [ui-lists](references/ui-lists.md): look from `.ai/ui/branding.json`, build from `.ai/ui/design-systems.json`. First entry that answers wins; note `source: <name>`. Lists present: run `scripts/check-ui-lists.mjs`; exit 1 → fix the list first
2. **Load nearest [ui-config](../ui-config/ui-config.md).** `.ai/ui/config.json` from the app path up; app overrides repo root. Present: validate; compose from its tokens, chrome, avoid
3. **Read the project.** Primitives, tokens, theme. A path-scoped design-system rule present: follow it; existing blocks before inventing ones. Repo has a design system and no rule: hand off to [ui-design](../../plan/ui-design/ui-design.md) step 3 ([template](../../plan/ui-design/references/design-system-rule.md)). Compose from two or three similar pieces. Principle 6 owns blocks
4. **[Interaction](../ui-interaction/ui-interaction.md).** Job, primary action, feedback, errors, states, access
5. **[Craft](../ui-craft/ui-craft.md).** Hierarchy, space, type, color, motion
6. **Fidelity.** A frame is pixel authority only when the plan marks it `exact` ([figma-fidelity](references/figma-fidelity.md)). `partial` and `reference` do not override the project system
7. **Proof.** Motion that travels gets a short recording ([verify-change](../../build/verify-change/verify-change.md))

## Principles

1. **Show what the user can use.** Human labels, not internals. Hide database keys, code constants, raw timestamps, schema terms, stack traces, and raw error payloads. A shareable reference number people use to find the same thing (ticket, request, order) is good UI: show it, make it copyable, and make it searchable or linkable.
   *Example:* show "In review" and order `# thr-1042`, not `IN_REVIEW` or a database key.
2. **Pick from what's known.** When options are known, choose instead of type.
   *Example:* a searchable picker over a free-text field for a known set.
3. **Design every state.** Empty, loading, error, success; narrow and wide.
4. **Accessible by construction.** Every control has a real, exact label; focus and contrast hold.
5. **Errors guide.** Say what went wrong and how to fix it, in the form the client can read.
   *Example:* field-level prose a person can act on — not a bare field name or raw payload.
6. **Build from blocks.** Branding (look) and the design system (blocks) stay separate layers; pages use blocks only; a missing block goes into the system first. The component list is an example starter set, not a mandate ([design-system-rule](../../plan/ui-design/references/design-system-rule.md)).
7. **Prove it like a user.** Journeys use only what is visible, record evidence, try bad input; scale by [tier-depth](../../../shared/tier-depth.md).

## Enforcement

| Layer | Rule |
|---|---|
| Lint | `shared/check-design-tokens.sh` flags raw hex/rgb/hsl outside configured design-system paths. Inline styles are allowed when values use tokens ([ui-craft](../ui-craft/ui-craft.md)). App repos only ([run-modes](../../../shared/run-modes.md) app detection / [stack-paths](../../../shared/stack-paths.md) `designSystemPathGlobs`; optional `.ai/design-system.json` `paths` / `exempt`). Libraries exempt |
| Gallery | One page shows every block in every state |
| Review | [review-ui](../../review/review-ui/review-ui.md) checklist keyed to principles 1–7 |
| Journey | `run/journeys` (boots `dev-mock`): visible labels and roles only; screenshots and video; bad input. Scale by [tier-depth](../../../shared/tier-depth.md); [verify-ui](../../build/verify-ui/verify-ui.md) owns the gate |

Matching a rendered original: [match-legacy-ui](../../plan/ui-design/references/match-legacy-ui.md).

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
