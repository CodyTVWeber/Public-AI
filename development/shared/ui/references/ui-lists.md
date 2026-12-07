# UI lists

Each repo declares two ordered precedence lists in `.ai/ui/`. The first entry wins a conflict; lower entries only fill gaps.

| File | Answers | Typical order |
|---|---|---|
| `branding.json` | Look: color, type, voice, imagery, motion feel | product or repo brand → company brand → generic default |
| `design-systems.json` | Build: components, tokens format, package and docs | repo components → company design-system package → framework design system → plain HTML/CSS with tokens |

## Fields

Each file is a non-empty JSON array of entries.

| Field | List | Value |
|---|---|---|
| `name` | both | Unique within its file |
| `source` | both | Figma URL, brand guide, tokens file path, or package name |
| `fidelity` | both | `exact`, `partial`, or `reference`, per [figma-fidelity](figma-fidelity.md) |
| `notes` | both | String; may be empty. Design-system entries record typography rules, e.g. `"Emphasis uses the semibold weight token; never bold"` ([review-ui](../../../review/review-ui/review-ui.md)) |
| `tokens` | branding | Repo-relative path that exists, or an object with any of `color`, `type`, `spacing`, `radius`, `motion`, `imagery`, `voice`. `{}` defers to the skill's own defaults |
| `package` | design-systems | Package name; `""` for none |
| `docs` | design-systems | Docs URL or path; `""` for none |
| `components` | design-systems, optional | Map of need → component name |

## Resolve

1. For each need, walk `branding.json` for the look and `design-systems.json` for the build, top down
2. Take the first entry that answers. Never invent a value an entry answers; a lower entry never overrides a higher one
3. Record the entry that supplied it: `source: <name>` in the skill's output or notes
4. No lists: use the skill's defaults and say `source: generic default (no .ai/ui lists)` once
5. `fidelity` sets how strictly the entry binds, per the table linked above

## Check

`node development/shared/ui/scripts/check-ui-lists.mjs [--root DIR]`: prints JSON; exit 0 valid or absent, 1 invalid, 2 usage, 3 root missing. `--help` lists every check.

## Example

```json
[
  { "name": "product", "source": "docs/brand.md", "fidelity": "exact", "tokens": "tokens/brand.json", "notes": "" },
  { "name": "generic-default", "source": "skill defaults", "fidelity": "reference", "tokens": {}, "notes": "" }
]
```

Scaffold: setup-repo writes both files with one generic default entry; `--without ui-lists` skips them.
