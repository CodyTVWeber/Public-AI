---
name: audio-pipeline
description: >
  Set up and run a two-stage local audio transcription pipeline: on-device STT,
  deterministic scrub, policy gate, publish, specialist-agent routing. Use for
  batching recordings from a private WebDAV Audio folder with zero cloud STT.
---

# Audio pipeline

Local STT → scrub → policy gate → publish → specialist agents.
Skeleton/muscles: [muscles-and-skeleton](../../shared/muscles-and-skeleton.md).
Layers: [layered-judgment](../../shared/layered-judgment.md).
Scheduled routine: [automations](../../shared/automations.md).
Single recording → actions: [process-recording](../../writing/process-recording/SKILL.md).

## Stages

| Stage | Owner | Entry |
|---|---|---|
| A deterministic skeleton | `scripts/run.sh` + local `stage_a.py` | flock, WebDAV list, STT, first scrub, `pending/` |
| B scheduled AI routine | [routine-prompt-template](references/routine-prompt-template.md) | policy gate, second scrub, `publish.sh`, route |

Detail: [README](README.md). Setup: [setup-guide](references/setup-guide.md).

## STT default

- Engine: `faster-whisper` via `ctranslate2`, CPU, `compute_type=int8`
- Model: `small` (`FW_MODEL` override: `base`, `medium`, `large-v3`)
- Decode: `beam_size=1`, `vad_filter=True`, `condition_on_previous_text=False`
- Never send audio to cloud STT

## Playbook

1. Install venv and WebDAV app-password per [setup-guide](references/setup-guide.md)
2. Place local `stage_a.py` under `$AUDIO_PIPELINE_HOME` (snippet in setup-guide; not shipped)
3. Schedule Stage B from [routine-prompt-template](references/routine-prompt-template.md)
4. Stage A: `scripts/run.sh` once. Exit 2 → abort, no retries
5. Stage B: policy-exclusion delete gate → LLM second scrub → `scripts/publish.sh` → route scrubbed summary + paths only
6. Silent when Stage A wrote 0 drafts under `pending/`

## Scripts

| Script | Role |
|---|---|
| `scripts/run.sh` | Stage A wrapper: `umask 077`, `flock -n`, env WebDAV/venv |
| `scripts/scrub.mjs` | Deterministic PII scrub (file or stdin) |
| `scripts/publish.sh` | Stage B publish: re-scrub, no-overwrite (exit 4), `MKCOL`, `PUT`, archive |

## Never

- Retry WebDAV after failure (Nextcloud brute-force 429 window)
- Publish or route policy-excluded audio
- Hand raw audio, raw transcript, or redacted secret values to specialist agents
- Commit a `.py` STT driver into this pack ([scripting-languages](../../shared/scripting-languages.md))
