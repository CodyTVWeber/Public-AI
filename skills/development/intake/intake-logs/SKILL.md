---
name: intake-logs
description: Admit NDJSON log lines that match a level and message substring into the factory as bug tickets. Use when error logs should start plan-implement-review without a tracker form.
---

# Intake logs

Experimental. Reads log lines; admits when `level` equals the pattern `level` and `message` contains the pattern `message` (case-sensitive).

## Trigger

Load when a stream of NDJSON log lines should enter the factory. Default pattern: [pattern.json](pattern.json) (`level` `error`, message contains `unhandled`).

## Script

`scripts/intake-log.mjs [--config FILE] [--input FILE] [--out DIR]` — no `--input` reads stdin. Non-matches: exit 0, empty stdout, no files.

On admit, stdout is one line: `{ticket, spawn}`.

## Ticket fields

| Field | Value |
|---|---|
| `source` | `logs` |
| `kind` | `bug` |
| `source_id` / `fingerprint` | sha256 hex of `level`, `message`, `service` (newline-separated; `service` empty when absent) |
| `title` | `<service>: <message>` when `service` is non-empty; else `message` |
| `body` | `level=…`, `service=…`, `message=…` |
| `signals` | `level=<pattern level>`, `message~<pattern message>` |

## Handoff

When the script admits a line, spawn **one** background agent whose task is the ticket object and whose phases are `plan`, `implement`, `review` (`plan-implement-review`). The script writes the spawn record only; it does not launch a process.

With `--out DIR`, the script also writes `ticket-<fingerprint>.json` and `spawn-<fingerprint>.json`.