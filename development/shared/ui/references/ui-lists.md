# UI lists

Each repo declares two ordered precedence lists in `.ai/ui/`. Two systems: branding is look and feel; the design system is the blocks and tokens that achieve it ([design-system-rule](../../../plan/ui-design/references/design-system-rule.md)). The first entry wins a conflict; lower entries only fill gaps.

| File | Answers | Typical order |
|---|---|---|
| `branding.json` | Look and feel: color, type, voice, imagery, motion feel | product or repo brand → company brand → generic default |
| `design-systems.json` | Blocks that achieve the brand: components, tokens format, package and docs | repo components → company design-system package → framework design system → plain HTML/CSS with tokens |

Start with default behavior: each entry names a system (source, docs) and the AI finds components and tokens in that system's docs. Add `components`, a `tokens` map, or `notes` only when the default pick turns out wrong.

## Fields

Each file is a non-empty JSON array of entries.

| Field | List | Value |
|---|---|---|
| `name` | both | Unique within its file |
| `source` | both | Figma URL, brand guide, tokens file path, or package name |
| `fidelity` | both | `exact`, `partial`, or `reference`, per [figma-fidelity](figma-fidelity.md) |
| `notes` | both | String; usually empty. Leave rules to the linked docs and the review skills; fill only what no source holds |
| `tokens` | branding | `{}` is the default (defers to the skill's own defaults). A repo-relative path that exists, or an object with any of `color`, `type`, `spacing`, `radius`, `motion`, `imagery`, `voice`, is a later tweak |
| `package` | design-systems | Package name; `""` for none |
| `docs` | design-systems | Docs URL or path; `""` for none |
| `components` | design-systems | Map of need → component name; optional; add only to correct a wrong default pick |

## Resolve

1. For each need, take the look from `branding.json`, then build it with `design-systems.json`, each top down. A design system that already implements the brand is used as-is
2. Take the first entry that answers. Never invent a value an entry answers; a lower entry never overrides a higher one
3. Record the entry that supplied it: `source: <name>` in the skill's output or notes
4. No lists: use the skill's defaults and say `source: generic default (no .ai/ui lists)` once
5. `fidelity` sets how strictly the entry binds, per the table linked above

## Check

`node development/shared/ui/scripts/check-ui-lists.mjs [--root DIR]`: prints JSON; exit 0 valid or absent, 1 invalid, 2 usage, 3 root missing. `--help` lists every check.

## Example

```json
[
  { "name": "product", "source": "docs/brand.md", "fidelity": "exact", "tokens": {}, "notes": "" },
  { "name": "generic-default", "source": "skill defaults", "fidelity": "reference", "tokens": {}, "notes": "" }
]
```

Scaffold: setup-repo writes both files with one generic default entry; `--without ui-lists` skips them.
