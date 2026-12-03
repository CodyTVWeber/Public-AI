# Live look

PROD visual check in [monitor-ui](../monitor-ui.md). Scripts: `skills/development/shared/ui/scripts/` (`--help` owns flags, output, exit codes). Read-only per [monitor](../../monitor/monitor.md) Hard rules.

## Inputs

| Input | From | None |
|---|---|---|
| URLs | Monitoring plan signal rows, else deploy proof | Ask once; signal `manual` |
| Session | Public, or a read-only `--storage-state` file someone provided | Public pages only; gated screens `manual` |
| Viewports, schemes | The verify run's flags (same flags = same file names) | Script defaults |
| Baseline PNGs | Verify-stage PNGs: the verify out dir, else the PR attachments | `exact` frame export; else AI judgment only, baseline `weak` |
| Fidelity | Plan **Design source of truth** | `reference` |

Never automate a login, accept a cookie wall by script, or submit a form. A login wall in the PNG → `manual`.

## Each tick

1. `ui-capture.mjs <url>... --out <tmp>/prod-<tick> --viewport <...> --scheme <...> [--mask <dynamic selector>]`
2. `ui-diff.mjs <baseline png> <prod png> --out <tmp>/diff-<png>` per pair
3. AI judgment for `partial` and `reference` pairs, and for any diff fail: layout break, missing section, wrong theme, error page. Content that differs by design (prices, dates, feeds) is not a regression
4. Build CURRENT JSON from the outputs below; `compare.sh` decides

| Signal | Value | Rule |
|---|---|---|
| `ui_diff_ratio` | Max `ratio` over `exact` pairs | `max_abs`, limit = plan threshold |
| `ui_bug_findings` | `totals.bug` | `max_abs`, limit = the verify run's count (usually 0) |
| `ui_errors` | `check:where` of console, request, and image findings | `forbid_new_keys` vs the verify run |
| `ui_judgment` | `ok` or `regressed` | `equals` `ok` |

Exit 4 or a missing PNG → value missing → `unknown`, never healthy. A `navigation` finding (error page, timeout) counts in `ui_bug_findings`.

## Report

Tick line: signals and the diff PNG paths. `degraded` → stop per monitor; evidence is the PROD PNG, the baseline PNG, and the diff. PNGs stay out of git and out of the monitoring log; the log names their paths. A regression reaches the board through monitor's final report into [intake](../../../intake/SKILL.md).
