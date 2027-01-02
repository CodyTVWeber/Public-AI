# Match replacement UI to rendered original

Method for matching a replacement UI to an original app's rendered screens. Owner: [ui-design](../ui-design.md). Compose bar: [ui](../../../shared/ui/ui.md). Boot: [run-modes](../../../../shared/run-modes.md) `run/dev-mock`.

## Method

1. Run the original under `run/dev-mock`
2. Crawl rendered output across paths, roles, sizes, and error states
3. Crawl the replacement the same way
4. Compare rendered output — not source styles alone
5. Match structure and wording (nav, labels, errors, chrome), not color alone
6. Report placeholders (dead nav, temporary switchers, audit-only actions); do not copy them as product

Brand tokens and shared blocks first, then restyle pages from them. Branding and design system stay separate layers ([ui](../../../shared/ui/ui.md) principle 6). Describe the crawl; this pack does not ship a crawler.
