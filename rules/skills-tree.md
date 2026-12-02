# Skills tree

Inherits [business-capability-structure](business-capability-structure.md): spoken domains at the top, nested folders narrower, agents lift and never sink. Names domains, nodes, and edges only.

| Domain | Nodes under `skills/` |
|---|---|
| `development` | `plan` · `build` · `review` · `ship` · `shared` · `chains` · `intake` (each holds skills) |
| `repo` | repo guardrails, risk tier and merge policy |
| `understand` | explain, search, track what exists |
| `writing` | outbound text, recorded speech |
| `life` | personal planning, household |
| `engineering` | design and debugging method |
| `experimental` | in development; not linked by `--skills all` |

- `plan` holds `align` → `ticket` → `write-plan`; `ticket` runs only when no ticket exists
- `intake` holds `intake-logs`; an admitted log line hands a ticket to `chains`
- Edges: `intake` → `chains`; `chains` → `plan`, `build`, `review`, `ship`; `review`, `ship` → `build/verify-change` (proof); `development` → `rules/`
- Skill name = directory name = frontmatter `name`. The parent path is not part of the name
- Each group folder has a `README.md`: one line per child; `start-here` stays at the top (router, not a domain)
- `development/shared/success`: shared predicate; callers are `build/verify-change` and `ship/monitor`
- Lift candidate: `chains/plan-implement-review/scripts` (used by `plan`, `build`, `ship`)
- Moves are their own commit; `scripts/lint/check-links.sh` must pass after
- Enforced by: review; `check-links.sh`, `check-skill-catalog.sh`
