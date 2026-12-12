# Interface cheat sheet

Details beyond the [ui-craft](../../ui-craft/ui-craft.md) and [ui-interaction](../../ui-interaction/ui-interaction.md) bars. Adapted from [interfaces.dev cheat sheet](https://interfaces.dev/magazine/issues/cheat-sheet). Project tokens and resolved lists win on conflict.

## Surface

- Nested radii concentric: outer = inner + padding
- Optical over geometric alignment; text-and-icon buttons get slightly less padding on the icon side
- One overhead light. Layered hue-tinted shadows (3–5): `0 1px 1px hsl(var(--sh)/.12)`, then larger, quieter layers. `--sh` is a hue, never grey
- 1px hairline ring: `inset 0 0 0 1px hsl(var(--sh)/.14)`
- Top specular `inset 0 1px 0 rgb(255 255 255/.55)` plus a subtle bottom edge. Glow is a `radial-gradient`, never a large blur filter
- SVG: `filter: drop-shadow(...)`. Hero SVG: `preserveAspectRatio="xMidYMid meet"` and matching CSS `aspect-ratio` from the viewBox. Never `slice` (crops the subject)
- Image gets a 1px inset outline, black 8% light mode, white 8% dark mode
- Icon stroke matches adjacent text weight
- Gap between groups at least 2x gap within a group

## Motion

- Press: `150ms cubic-bezier(.22, 1, .36, 1)`, `translateY(2px) scale(.97)`
- Enter from `scale(.94)` plus fade. Exit subtler than enter
- Menus scale from the trigger (set `transform-origin`); a menu opened often skips the open animation
- Name properties in `transition`; never `transition: all`. Animate `transform` and `opacity` only
- Transitions for interactions (reversible mid-flight); keyframes for one-time sequences
- Icon swap: crossfade with scale 0.25 to 1 and blur out/in
- Stagger entering content in small groups; no load-time animation unless intended
- Off during light/dark theme switch. `will-change: transform` only if 1-2px jitter appears
- Wrap hover styles in `@media (hover: hover)`; animation in `prefers-reduced-motion: no-preference`
- `touch-action: manipulation` on controls; `none` on playable pads

## Type

- Offline-first: system stack, zero font CDN, no `@import` of fonts, no `<link>` to a font host
- Body: `ui-sans-serif, system-ui, -apple-system, "Segoe UI", Roboto, "Noto Sans", sans-serif`
- Display: the same stack or `ui-serif, "Iowan Old Style", Palatino, Georgia, serif`; tracking `-0.02em`
- A licensed `woff2` already in the repo may lead the stack; `woff` fallback; no `ttf`/`otf` on the web
- `tabular-nums` for timers, counters, prices, tables
- `text-wrap: balance` headings, `pretty` descriptions, neither on long-form
- `overflow-wrap: break-word` for long words, links, IDs; `nowrap` for labels and badges
- Truncated text stays reachable (tooltip or expand)
- Source in normal case; `text-transform` for display casing
- Curly quotes, en dash ranges, em dash asides, true ellipsis
- `text-decoration-skip-ink: auto` keeps underlines off descenders

## Color

- Hue-tinted neutrals; never pure `#000` or `#fff`
- Gradients: `in oklch` (vivid midtones); oklab even brightness; srgb muted midtones
- 60-30-10: surface, secondary, accent
- Every palette step has a purpose; delete unused
- Components use semantic tokens named by purpose, not appearance
- "Accent" is the brand color; "primary" never means both brand and body text
- Contrast measured against the color directly behind the element
- Gray text never sits on a colored fill. Prompt copy on a dark surface is near-white, not grey
- Dark mode is its own palette, not an inversion; one switch method (media query or class), not both

## Access and forms

- Native `button` and `a` before custom markup
- Scope base button styles (`:where(button)` or a class). A generic `button { display: inline-flex; background; padding }` overrides accent buttons and card layouts
- `:focus-visible`, not `:focus`; never drop the outline without a replacement
- `tabindex` 0 or -1 only
- Icon-only button gets `aria-label`; no `aria-hidden` on a focusable element
- Alt text states purpose; empty alt for decoration; `pointer-events: none` on decoration
- Input: visible label, matching `type` and `inputmode`; never block paste
- Submit stays enabled until the request starts; validate on submit; `aria-invalid`, `aria-describedby` to the error, focus the first invalid field
- Hit area at least 24px floor; 44px touch, 40px desktop; no overlap
- `role="status"` for routine updates; `role="alert"` only for urgent errors
- `scroll-margin-top` so anchors clear sticky headers
- Mobile shell: `padding-bottom: env(safe-area-inset-bottom)`; `overscroll-behavior: none`

## Copy

- Confirm buttons name the outcome, paired with Cancel
- Same label for "next" at every step of a flow
- Link text names the destination, never "click here"
- One capitalization style; sentence case default
- A toggle is labeled by its on state
- Empty state: what belongs here plus one action
- Address the reader as "you"
