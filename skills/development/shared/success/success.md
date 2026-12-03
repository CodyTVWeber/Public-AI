---
name: success
description: Whether a UI or database change succeeded, as one predicate both verify and monitor call. Use when verify-change or monitor dispatches by change type, or when a sub-skill needs the shared route and evidence shape.
---

# Success predicate

`scripts/define.sh` is the single callable predicate. It prints JSON for a change type and a timing (`local` for pull-request proof, `deployed` for post-deploy signals).

## Types

| Type | Status |
| --- | --- |
| ui | defined |
| database | defined |
| backend | noted |
| client | noted |
| edge | noted |

Defined types get a sub-skill under `build/` or `ship/`. UI screens render through `../ui/scripts/ui-capture.mjs` and `ui-diff.mjs` in both. Noted types stay in the parent playbook with the route and evidence from `define.sh`.

## Script

```bash
skills/development/shared/success/scripts/define.sh --type TYPE --where local|deployed
```

Stdout includes `type`, `where`, `status`, `route`, `evidence`, and `cross_layer` on every response. Defined types also include `success`. Noted types include `note`. Extra keys follow the where-object (`steps`, `read_only`, `trace_id`).

## Cross-layer flag

When `cross_layer.solved` is false, record the flag on the PR or monitoring log and stop. Do not reconcile layers in this skill.

## References

| File | Role |
| --- | --- |
| [references/backend.md](references/backend.md) | Deployed backend checks |
| [references/client.md](references/client.md) | Deep client logic |
| [references/edge.md](references/edge.md) | Edge HTTP handlers |

Callers: [`verify-change`](../../build/verify-change/verify-change.md), [`monitor`](../../ship/monitor/monitor.md).