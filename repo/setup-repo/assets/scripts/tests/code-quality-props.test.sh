#!/usr/bin/env bash
set -uo pipefail
here="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
. "$here/cc-lib.sh"
new_tmp

fx Card.tsx <<'FIX'
export function Card({ title, body, footer, tone, onClose }: CardProps) {
  return <section>{title}</section>;
}
FIX
expect_rule "component with five props" Card.tsx param-count

fx Panel.jsx <<'FIX'
export const Panel = ({
  title,
  body: content = [1, 2],
  footer,
  tone,
  onClose,
}) => <section>{title}</section>;
FIX
expect_rule "arrow component with five props" Panel.jsx param-count

fx Chip.tsx <<'FIX'
export function Chip({ label, tone, size, onClose, ...rest }: ChipProps) {
  return <span {...rest}>{label}</span>;
}
FIX
expect_clean "component with four props and a rest" Chip.tsx

fx totals.ts <<'FIX'
export function totals({ price, count, tax, fee, tip }: Order) {
  return price;
}
FIX
expect_clean "options object outside a component" totals.ts

finish
