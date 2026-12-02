# Database watch

The predicate is `skills/development/shared/success/scripts/define.sh --type database --where deployed`. This file is the procedure.

Read-only. The change names each SELECT. The shape is shared.

| Signal | Query returns | Fail |
| --- | --- | --- |
| works | The object matches the claimed outcome | Any other value |
| error | Count of the prior failure signature since apply | Above the baseline |
| data | Failed job count for this job | Above the baseline |

Do not apply migrations. Do not call a function that writes. Do not read secrets. Record counts and signatures.

No value, or zero scheduled runs in the window: verdict `unknown`. The window covers at least one scheduled run.
