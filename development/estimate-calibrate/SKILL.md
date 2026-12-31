---
name: estimate-calibrate
description: Calibrate a quote from core overlap, comparable anchors, and a low/mid/high band before any price is given.
min-tier: standard
---

# estimate-calibrate

Rule: [estimate-calibrate](estimate-calibrate.md).

```
node development/estimate-calibrate/scripts/estimate-calibrate_run.mjs --id <chunk> --scope <text|file> --core <file> [--scale <n>] [--standalone <h>] [--json]
```

Run this before a quote. The script prints the overlap checklist and the low / mid / high band. The rule covers TBD add-ons and hours back-calculated from a fixed fee.
