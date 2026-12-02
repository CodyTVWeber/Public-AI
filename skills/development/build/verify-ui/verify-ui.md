---
name: verify-ui
description: PR proof for a UI change, via the shared success predicate. Use when verify-change dispatches a UI diff before merge.
---

# Verify UI

Timing: pull request, before merge.

## Command

```bash
skills/development/shared/success/scripts/define.sh --type ui --where local
```

## Route and evidence

Route is PR Proof. Evidence kinds come from stdout `evidence` (for example `image`, `video`, `log`, `diagram`). Put captures in the PR Proof table. A runtime change also has a **Diagram** section.

## Cross-layer

Record `cross_layer` from stdout. Do not reconcile layers here.

## Not here

Database, backend, and client changes use other skills or the parent playbook. See [`verify-change`](../verify-change/verify-change.md) Change types.