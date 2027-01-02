# Pick a design system

Order: reuse > adopt > build. Stop at the first that fits. Branding vs design system: [ui-lists](../../../shared/ui/references/ui-lists.md). Blocks and tokens: [design-system-rule](design-system-rule.md).

## Inventory

| Look in | Signal |
|---|---|
| `.ai/ui/design-systems.json`, `.ai/ui/branding.json` | Listed systems and brand; first entry that answers wins ([ui-lists](../../../shared/ui/references/ui-lists.md)) |
| Package manifest | A component library or token package already installed |
| Theme and token files | CSS variables, a theme object, or a token JSON |
| Agent rules | A path-scoped design-system rule |
| Figma | A team library the user names |
| Running app | Boot `run/dev-mock` ([run-modes](../../../../shared/run-modes.md)), crawl rendered HTML/CSS, trace each token and block to its source |

## Choose

| Choice | When | Next |
|---|---|---|
| Reuse | The repo or lists already name a system that covers the screen | Use its components and tokens; extend only the gap |
| Adopt | No system, and a public one fits the stack and the brand can theme it | Install it; map brand colors and type to its tokens; write the rule |
| Build | Nothing fits: the brand cannot be themed, or the stack has no maintained option | Build steps below |

Adopt test, all must pass:

- Maintained, with a public license that allows the use
- Fits the stack: framework, styling approach, and server rendering if used
- Meets the contrast and target sizes in [ui](../../../shared/ui/ui.md) Sources
- Themeable through tokens, not overrides

## Build or extend

1. **Tokens.** Color (semantic names with AA pairs), type scale, spacing scale, radius, breakpoints, shadow, and motion durations. One file, one source
2. **Components.** Shared blocks [design-system-rule](design-system-rule.md) names, only as the screen needs. Each gets states (default, hover, focus-visible, active, disabled, loading, error) and the bars in [ui-interaction](../../../shared/ui-interaction/ui-interaction.md) and [ui-craft](../../../shared/ui-craft/ui-craft.md). Gallery page shows every block in every state
3. **Rule.** Fill [the design-system rule](design-system-rule.md) so later agent work routes to the system
4. **Lists.** Add the system to `.ai/ui/design-systems.json`; run `node development/shared/ui/scripts/check-ui-lists.mjs`

A component used once stays local. The second user lifts it into the system. Matching a legacy app: derive branding and blocks from rendered HTML/CSS under `run/dev-mock`, not templates alone.
