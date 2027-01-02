# Design system

UI work starts from a design system. Pages compose only its tokens and shared blocks. A missing block lands in the design system first, then the page uses it.

## Tokens

Shared names, one source:

| Kind | Holds |
|---|---|
| Color | Semantic pairs with AA contrast (text on surface, accent on surface) |
| Type | Family, size, weight, line height |
| Spacing | Scale steps |
| Radius | Scale steps |
| Breakpoints | Width names the layout reads |

No raw color, type size, spacing, or radius on a page. Token only.

## Blocks

Shared, beautiful components the app owns:

- Layout, header, nav
- Card
- Buttons
- Form field (label, help, inline error, required mark)
- Searchable picker
- Checkbox and radio with adjacent label
- Table
- Alert
- Empty and loading states
- Badge
- Modal

Pages use these blocks and tokens only. One-off UI or page-local raw colors fail the floor.

## Match an existing app

Derive the system from the app's rendered HTML and CSS. Boot with `run/dev-mock` ([run-modes](run-modes.md)), crawl the live UI, and capture what ships. Templates alone are not enough. Trace each token and each block to its source in that capture.

## Usability

- Known records → searchable picker. Never free text for a known set
- Errors say what is wrong and how to fix it. A bare field name is not an error
- Client and server both validate

## Enforcement

| Layer | Rule |
|---|---|
| Lint | `shared/check-design-tokens.sh` flags raw hex/rgb/hsl and ad-hoc inline styles outside configured design-system paths. App repos only ([run-modes](run-modes.md) app detection / [stack-paths](stack-paths.md) `designSystemPathGlobs`; optional `.ai/design-system.json` `paths` / `exempt`). Libraries exempt |
| Gallery | One page shows every block in every state |
| Review | [review-ui](../development/review/review-ui/review-ui.md) requires design-system parts only |
| Journey | Label-driven first-session checks use visible text (labels and roles; no test ids), record screenshots and video, and try bad input. Scale evidence by [tier-depth](tier-depth.md); [verify-ui](../development/build/verify-ui/verify-ui.md) owns the gate |

## Page patterns

Reusable page templates sit on these blocks. Detail lives with the app's pattern catalog when that catalog exists.

## Agent rule template

Path-scoped consumer rule shape: [design-system-rule](../development/plan/ui-design/references/design-system-rule.md). Pick or extend a system: [ui-design](../development/plan/ui-design/ui-design.md).
