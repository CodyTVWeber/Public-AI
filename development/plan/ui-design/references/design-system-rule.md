# Design-system rule (template)

A repo with a design system gets one path-scoped agent rule that routes UI work to the system's docs and components. Copy to `.ai/rules/design-system.md` (or the agent's rules dir), fill `<placeholders>`. Source list: [ui-lists](../../../shared/ui/references/ui-lists.md) `design-systems.json`. Owner skill: [ui-design](../ui-design.md). Shared compose bar and principles: [ui](../../../shared/ui/ui.md).

Branding (`.ai/ui/branding.json`) is look. This rule and `design-systems.json` are the blocks and tokens that achieve it.

## Tokens

Shared names, one source:

| Kind | Holds |
|---|---|
| Color | Semantic pairs with AA contrast (text on surface, accent on surface) |
| Type | Family, size, weight, line height |
| Spacing | Scale steps |
| Radius | Scale steps |
| Breakpoints | Width names the layout reads |

No raw color, type size, spacing, or radius on a page. Token only. Utility classes preferred for short styling; plain CSS fine; inline styles allowed where needed. Values stay tokens. Lint: `shared/check-design-tokens.sh` (raw hex/rgb/hsl).

## Blocks

Pages use design-system blocks and tokens only. A missing block goes into the design system first, then the page uses it. One gallery page shows every block in every state. Page templates sit on these blocks when the app keeps a pattern catalog. Matching a rendered original starts with tokens and blocks ([match-legacy-ui](match-legacy-ui.md)).

Example starter set (not a mandate — pick what the product needs):

- Layout and chrome
- Button
- Field (label, help, inline error)
- Choice (picker, checkbox, radio)
- Table
- Alert, empty, loading
- Overlay

## Shape

| Part | Content |
|---|---|
| Frontmatter `paths:` | Globs of the UI module the rule covers. Rule loads only when those files are touched |
| Scope line | States the module and that doc paths are relative to `<module-root>` |
| Values | 2-3 principles each traced to a rule below; no taste prose beyond that |
| Hard rules | Always-enforced bans, each with the allowed alternative |
| Pre-checks | Read the component spec first; verify token against the allowlist; check the layout decision tree |
| Post-edit self-review | Scan own diff for each ban; fix before reporting |
| Primitives table | Need → component → what it replaces |
| Docs by task | Task → the one doc to read. Rest not read |

## Template

```markdown
---
paths:
  - "<module-glob>/**/*"
---

# <Module> design system rules

Scoped to `<module-root>`. Paths below are relative to it.

## Hard rules

- No literal colors, font sizes, weights, or shadows: use `<token-prefix>-*` from `<tokens-doc>`
- No `<banned-utility-classes>` on elements the framework does not own: scoped CSS with tokens, or a primitive
- Icons only from `<icon-sets>`; never the framework default set
- `<component-gotcha>`: one line each, with the failure it prevents

## Before writing UI

1. Search `<component-index>` and the specs in `<components-dir>/<Name>/<Name>.md`. Use an existing component before writing one
2. No spec for a component you need: flag the gap, do not guess its props
3. Layout: follow `<layout-decision-tree>` before raw CSS

## After editing

Scan the diff for literals, banned classes, and spacing tokens used as element sizes. Fix first.
Layout changes: check at narrow, mid, and wide with uneven content; say what you checked.
Accessibility fixes: record the repro (client, assistive tech, steps) before and after.

## Primitives

| Need | Use | Not |
|---|---|---|
| `<need>` | `<Component>` | `<raw pattern>` |

## Read by task

| Task | Read |
|---|---|
| Edit a component | its spec |
| Pick a token | `<tokens-doc>` |
| New component | `<index-doc>` + nearest similar spec |
| UX copy | `<voice-doc>` |
```

## Rules for writing it

- Every ban names its alternative; a ban alone stalls the agent
- Cross-check token names against the allowlist; invented names (`--text-secondary`) are the common miss
- Scope with `paths:`; a repo-wide rule for one module wastes context elsewhere
- Point to docs by task; never inline the whole design system
- One gotcha per line, tied to a failure seen
