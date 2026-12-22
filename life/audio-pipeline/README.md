# Audio pipeline

Two-stage local transcription for a private WebDAV `/Audio/` folder.
Stage A is the deterministic skeleton. Stage B is the scheduled AI routine (muscles).
Framing: [muscles-and-skeleton](../../shared/muscles-and-skeleton.md), [layered-judgment](../../shared/layered-judgment.md), [automations](../../shared/automations.md).
Single-recording action extraction: [process-recording](../../writing/process-recording/SKILL.md).

## Transcription (Stage A)

One local CPU pipeline. Speaker-labeled lines. Zero cloud STT.

| Layer | What |
|---|---|
| Primary STT | `transcribe-cli` (`transcribe.cpp`) + Cohere Transcribe 2.0 Nano Q8 GGUF (`AUDIO_STT_MODEL`); word timestamps |
| Primary diarization | `parakeet.cpp` `diarize` + Nemotron-3 Diarization Q8 GGUF; no denoise |
| Merge | Align diarization turns to word timestamps → `[SPEAKER_n]` lines |
| Fallback ladder | full file → 300s → 60s → 15s chunks → `faster-whisper` small (`int8`, `word_timestamps=True`) as the rare last step only |

Advance the ladder on: Cohere 512-token cap, CTC alignment failure, repetition loop.
`faster-whisper` is not a second parallel pipeline.

## Stage A (deterministic skeleton)

Entry: `scripts/run.sh` → local `stage_a.py` under `$AUDIO_PIPELINE_HOME`.

| Step | Behavior |
|---|---|
| Lock | `umask 077`; `flock -n` on `run.lock` (single flight) |
| List | One WebDAV `PROPFIND` `Depth: infinity` on `/Audio/`; app-password auth; **zero retries**; any WebDAV failure → exit 2 |
| Skip | Fail-open `/Audio/skip.txt`: one filename or path per line; `#` comments; listed files are ignored without code edits |
| Settle | `--settle-min` (default 60): skip files whose mtime is younger than the gate |
| State | `state.json` tracks `backlog` / `done` / `deleted`; backlog is not reprocessed automatically |
| Audio | Stream to a temp file; delete immediately after STT; raw transcript stays in memory only |
| Scrub | First-pass deterministic PII via `scripts/scrub.mjs` (`[REDACTED-TYPE]` tags) |
| Draft | Keyword topic classifier + draft summary; write scrubbed `.md` + `.json` manifest to local `pending/` only |

## Stage B (scheduled AI routine)

Entry: scheduled agent with [routine-prompt-template](references/routine-prompt-template.md).
Silent when `pending/` has 0 drafts to process.

| Step | Behavior |
|---|---|
| Policy gate | Confidential work meetings (generic exclusion list): one WebDAV `DELETE` of audio (+ any transcript) to trash; delete local draft; mark `deleted` in `state.json`; never publish or route. Unsure → hold and ask |
| Second scrub | LLM pass catches spelled-out or split secrets missed by regex; same `[REDACTED-TYPE]` tags |
| Summary | 1–2 line scrubbed summary |
| Publish | `scripts/publish.sh`: safety-net re-scrub; remote exists → exit 4 skip; `MKCOL YYYY-MM/`; WebDAV `PUT` to `/Audio/Transcripts/YYYY-MM/`; local archive `published/YYYY-MM/`; update `state.json` |
| Route | Hand scrubbed summary + paths only to specialist agents (Health, Finance, Home, Tasks, Records). Never raw audio, raw transcript, or redacted values |

## Layout

```
$AUDIO_PIPELINE_HOME/
  run.lock
  state.json
  stage_a.py          # local only; snippet in references/setup-guide.md
  pending/            # Stage A drafts
  published/YYYY-MM/  # local archive after publish
```

Remote (WebDAV user root):

```
Audio/
  skip.txt
  <recordings>
  Transcripts/YYYY-MM/<draft>.md
```
