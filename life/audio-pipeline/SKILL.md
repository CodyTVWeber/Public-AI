---
name: audio-pipeline
description: >
  Set up and run a two-stage local audio transcription pipeline: on-device STT
  with speaker diarization, deterministic scrub, policy gate, publish,
  specialist-agent routing. Use for batching recordings from a private WebDAV
  Audio folder with zero cloud STT.
---

# Audio pipeline

Local STT + diarization → scrub → policy gate → publish → specialist agents.
Skeleton/muscles: [muscles-and-skeleton](../../shared/muscles-and-skeleton.md).
Layers: [layered-judgment](../../shared/layered-judgment.md).
Scheduled routine: [automations](../../shared/automations.md).
Single recording → actions: [process-recording](../../writing/process-recording/SKILL.md).

## Stages

| Stage | Owner | Entry |
|---|---|---|
| A deterministic skeleton | `scripts/run.sh` + local `stage_a.py` | flock, WebDAV list, STT+diarize, first scrub, `pending/` |
| B scheduled AI routine | [routine-prompt-template](references/routine-prompt-template.md) | policy gate, second scrub, `publish.sh`, route |

Detail: [README](README.md). Setup: [setup-guide](references/setup-guide.md).

## Transcription stack (one pipeline)

Primary (local CPU, speaker-labeled, zero cloud STT):

| Role | Tool | Model |
|---|---|---|
| STT | `transcribe.cpp` / `transcribe-cli`, word timestamps | Cohere Transcribe 2.0 Nano Q8 (GGUF via `AUDIO_STT_MODEL`) |
| Diarization | `parakeet.cpp` `diarize`, no denoise | Nemotron-3 Diarization Q8 (`nemotron-3-diarization-q8_0.gguf`) |

Merge diarization turns with word timestamps → speaker-labeled lines.
Set `AUDIO_STT_MODEL` to the vendor Q8 GGUF for Cohere Transcribe 2.0 Nano (see setup-guide).

Failure fallback ladder (same pipeline, not a second path):

1. Full file
2. 300s chunks
3. 60s chunks
4. 15s chunks
5. `faster-whisper` small only (`Systran/faster-whisper-small`, `int8` CPU via `ctranslate2`, `word_timestamps=True`) — rare last step. `FW_MODEL`: `base` / `medium` / `large-v3` by hardware

Ladder advance triggers: [README](README.md#transcription-stage-a).

## Playbook

1. Install primary binaries, GGUF weights, fallback venv, WebDAV app-password per [setup-guide](references/setup-guide.md)
2. Place local `stage_a.py` under `$AUDIO_PIPELINE_HOME` (snippet in setup-guide; not shipped)
3. Schedule Stage B from [routine-prompt-template](references/routine-prompt-template.md)
4. Stage A: `scripts/run.sh` once. Exit 2 → abort, no retries
5. Stage B: policy-exclusion delete gate → LLM second scrub → `scripts/publish.sh` → route scrubbed summary + paths only
6. Silent when Stage A wrote 0 drafts under `pending/`

## Scripts

| Script | Role |
|---|---|
| `scripts/run.sh` | Stage A wrapper: `umask 077`, `flock -n`, env for WebDAV + STT/diarize paths |
| `scripts/scrub.mjs` | Deterministic PII scrub (file or stdin) |
| `scripts/publish.sh` | Stage B publish: re-scrub, no-overwrite (exit 4), `MKCOL`, `PUT`, archive |

## Factory signal

Published summaries and specialist routes stay local. When a scrubbed item asks for a codebase or AI-setup change, emit through `development/intake/scripts/emit-change-request.mjs` with generic facts only. Never queue raw or private transcript text. Contract: [Personal sources](../../development/intake/references/sub-intake.md#personal-sources).

## Never

- Retry WebDAV after failure (Nextcloud brute-force 429 window)
- Publish or route policy-excluded audio
- Hand raw audio, raw transcript, or redacted secret values to specialist agents
- Run `faster-whisper` as a parallel primary path
- Commit a `.py` STT driver into this pack ([scripting-languages](../../shared/scripting-languages.md))
