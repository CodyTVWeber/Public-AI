---
name: ui-design
description: Decide how a UI change should look before it is built. Picks or builds the design system, makes prototypes, and sets Figma fidelity. Use from discover or align when the work has a screen, when the user says /ui-design, design system, prototype, or mockup, or as `ui-design quick` from write-plan or implement when the plan has no Design section.
argument-hint: "[quick] [screen, flow, or spec path]"
---

# UI design

One owner for design decisions. Stations link the output; they do not ask for Figma links themselves.

Two systems ([ui-lists](../../shared/ui/references/ui-lists.md)):

| System | List | Owns |
|---|---|---|
| Branding | `.ai/ui/branding.json` | Look and feel: color, type, voice, imagery, motion feel |
| Design system | `.ai/ui/design-systems.json` plus the path-scoped [design-system rule](references/design-system-rule.md) | Blocks and tokens that achieve the brand |

Shared build bar: [ui](../../shared/ui/ui.md).

## When

| Caller | Mode |
|---|---|
| `discover`: a usability test on a UI bet | Full; the prototype is the test |
| `align`: spec has `ui: true` | Full, or `quick` when the screen reuses a known pattern |
| `write-plan` or `implement`: the plan has no Design section | `quick`, written back into the plan |
| A person: "which design system", "build a design system", "prototype this" | Full |

`quick` = steps 1, 2, and 5. No prototype and no build.

## Order

1. **Inventory.** Read `.ai/ui/` lists ([ui-lists](../../shared/ui/references/ui-lists.md)), repo tokens, theme, and components, any path-scoped design-system rule, and the Figma libraries the user names. Note what exists. UI work confirms branding and a design system exist, or names building them as step one
2. **Pick the system.** Reuse what exists. Otherwise adopt a public system. Build only when neither fits ([pick-design-system](references/pick-design-system.md)). Name the choice and one reason
3. **Build or extend** (only when step 2 says so). Tokens first, then the blocks the screen needs ([design-system-rule](references/design-system-rule.md)), then the path-scoped rule. Each new component needs a second user before it is lifted into the system. Matching a rendered original: [match-legacy-ui](references/match-legacy-ui.md)
4. **Prototype** (full mode). The cheapest form that answers the open question ([prototypes](references/prototypes.md)). States: empty, loading, error, and done. Throwaway code stays off the main branch
5. **Fidelity.** Mark each frame `exact`, `partial`, or `reference` ([figma-fidelity](../../shared/ui/references/figma-fidelity.md)). No frame → `None.` and the system decides

Bars for prototypes in code: [ui-interaction](../../shared/ui-interaction/ui-interaction.md) and [ui-craft](../../shared/ui-craft/ui-craft.md).

## Output

End the reply with this block. The caller pastes it into the spec's Design sources section or the plan's **Design** section.

```
Design system: <name> (<reuse|adopt|build>): <reason>
Design source of truth: <table: Frame | Link | Authority> | None.
Prototypes: <link and the question each answers> | None.
Rule: <path to the design-system rule> | offered | None.
```

## Rules

- Never pick a system the repo cannot install; name the blocker instead
- A `quick` pass that finds no system writes `Design system: none` and a Risk row in the plan
- Prototype results feed the bet or spec; never ship prototype code as the change
- Pages compose only design-system blocks and tokens; a missing block goes into the design system first ([ui](../../shared/ui/ui.md))
- Day-one blocks and display bans (FileField, inline search, CSS required marks; no raw ids/enums/ISO dates) live in [design-system-rule](references/design-system-rule.md)
