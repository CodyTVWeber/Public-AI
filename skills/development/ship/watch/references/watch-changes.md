# Watch changes

`mr-watch.sh` output: `{first, done, actions[], changes[{kind, action, detail}], snapshot, next_wait_s}`. `next_wait_s` is the sleep before the next tick: first tick or any change 30; quiet adds `--step` (30) to the stored previous wait (kept next to the snapshot), capped 120 while a pipeline runs or is pending, else 300; override with `--min`, `--max-running`, `--max-idle`, `--step` (seconds). Draft PR/MR: 300, +300, caps 900 / 3600, via `--draft-min`, `--draft-step`, `--draft-max-running`, `--draft-max-idle`; draft → ready is a change. State lives under `$PIR_WATCH_DIR` or `<git dir>/pir-watch` (untracked); `--peek` reads without saving, `--reset` starts over. First tick (no snapshot, or `--reset`): every open actionable thread (unresolved, last note not ours, not a bot) and general note is reported in full, plus pipeline and merge state; only metadata (title, labels, ...) is the baseline. Later ticks report a thread again whenever its newest note is a new one by someone other than us, even from the same author.

| Kind | Action | Fires when |
|---|---|---|
| `pipeline_failed` | `fix_ci` | pipeline turned failed, new head sha while failed, or a new failed job |
| `quality_gate_failed` | `fix_ci` | a Sonar or quality-gate status check turned failed |
| `threads` | `triage_comments` | unresolved human thread is new, or its newest note is new and not ours |
| `general_notes` | `triage_comments` | new non-resolvable human note (hard: ask in a new note, [Hard flow](comment-triage.md#hard-flow)) |
| `needs_integrate` | `integrate` | conflicts, behind target, or `need_rebase` appeared or got worse |
| `head_moved_by_other` | `integrate` | new commits whose author email is not `git user.email` |
| `title`, `description`, `ticket_keys`, `target` | `replan` | edited, a ticket key in title or description added or dropped, base branch changed |
| `thread_reopened`, `resolved_fix_failed` | `triage_comments` | a resolved thread is unresolved again (even when our note is last); the pipeline of the sha we resolved a thread on failed |
| `thread_resolved` | `report_only` | a thread left the unresolved list |
| `labels`, `draft`, `reviewers`, `approvals` | `report_only` | changed; approvals show added and revoked |
| `pipeline`, `state` | `report_only` | pipeline went green or canceled; merged or closed (`done: true`) |

Own pushes stay silent (the new pipeline surfaces on its own). Bots and system notes never raise `threads` or `general_notes`.
