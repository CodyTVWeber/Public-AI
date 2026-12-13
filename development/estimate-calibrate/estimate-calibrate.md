# Estimation calibration

Calibrate effort before a quote. Script: [estimate-calibrate_run.mjs](scripts/estimate-calibrate_run.mjs).

## Decompose against core first

Break the scope into items. Match each item to capabilities the core already has. Price the uncovered remainder. A standalone full-module price applies only when no item overlaps core.

## Anchor, then swap actuals

Anchor hours to comparable chunks that are already priced or completed. Apply the AI-assisted scale factor from the core manifest (`scale` in the manifest, or `--scale`). When a chunk finishes, replace its priced hours with actual hours. The script reports basis `priced`, `mixed`, or `actual`.

## Band and checklist

Require a low / mid / high band and a "What core already covers" checklist before any quote. The script prints both. A quote without that checklist is not ready.

## Uncertain add-ons

Mark an uncertain add-on as TBD hours. Revisit it after the early chunks finish, and rerun calibration with those actuals in the anchor list.

## Hours from a fixed fee

When a chunk is priced as a fixed fee, back-calculate hours as fee divided by the engagement's hourly basis. Use that hour count as the anchor. Do not invent a second rate.
