# Match replacement UI to rendered original

Method for matching a replacement UI to an original app's rendered screens. Owner: [ui-design](../ui-design.md). Compose bar: [ui](../../../shared/ui/ui.md). Fake accounts and boot: [run-modes](../../../../shared/run-modes.md) `run/dev-mock`.

## Crawl

1. Boot the original under `run/dev-mock` with fake accounts
2. Crawl every route, role, and form path — valid, invalid, empty, and odd input
3. Save rendered HTML, screenshots, and computed styles
4. Crawl the replacement the same way
5. Compare rendered output, not source CSS alone, at narrow and wide widths and in error states
6. Keep the crawl script reusable across apps; describe it here, do not ship a crawler from this pack

## Order

1. Brand tokens and shared components first
2. Restyle pages only from those blocks
3. Brand and design system stay separate layers ([ui-lists](../../../shared/ui/references/ui-lists.md))
4. Record multiple brands as separate list entries; borrow between them only for basic gaps, and state each borrow explicitly
5. Record why the system was built rather than adopted ([pick-design-system](pick-design-system.md))
6. Path-scoped rule: pages use design-system parts only ([design-system-rule](design-system-rule.md))

## What to match

| Surface | Match |
|---|---|
| Structure | Nav order, headings, button labels, error wording — not colors alone |
| Login | Centered card, logo, background, spacing, visible error |
| Signed-in chrome | Header height, logo size, user name, role badge, sign-out, side-nav title |
| Casing | Display casing (role names and labels) is part of the look even when stored values are lowercase |

## Checks

- Contrast of muted text on dark headers
- Focus rings, labels, and required marks (CSS `::after`; hide only where the original login lacks them)
- Empty, loading, and error states
- Header actions wrap at narrow widths
- A restyle changes chrome only; never rewrite content another change already shipped
- Server-rendered login and the client-rendered login shown after sign-out can differ — check both
- Visible copy uses human labels and locale dates — never raw ids, enum constants, or ISO timestamps
- Crawl and parity use visible labels, roles, and placeholders only — never element ids or store knowledge

## Report, do not copy

| Signal in the original | Treat as |
|---|---|
| Placeholder nav links | Not routes |
| Role switcher | Behavior, not looks |
| Placeholder actions that only audit | Not features |
