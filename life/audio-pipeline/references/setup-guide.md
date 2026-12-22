# Audio pipeline setup

Local CPU STT + diarization + WebDAV env for Stage A. No cloud STT.
One pipeline: Cohere Transcribe + Nemotron diarization primary; `faster-whisper` only as the rare last fallback step.

## Primary binaries and weights

Build or install locally:

| Binary | Role |
|---|---|
| `transcribe-cli` (`transcribe.cpp`) | STT with word timestamps |
| `parakeet.cpp` `diarize` | Speaker diarization (no denoise) |

Place GGUF weights under a local models dir (example layout; paths are yours):

```
$AUDIO_MODELS/
  <Cohere Transcribe 2.0 Nano Q8 GGUF>
  nemotron-3-diarization-q8_0.gguf
```

| Model | How to name the file |
|---|---|
| Cohere Transcribe 2.0 Nano Q8 | Vendor Q8 GGUF for that release; export as `AUDIO_STT_MODEL` (basename). Public docs omit the dotted weight token so the privacy gate stays clean |
| Nemotron-3 Diarization Q8 | `nemotron-3-diarization-q8_0.gguf` |

## Primary invoke (sketch)

```bash
transcribe-cli \
  -m "$AUDIO_MODELS/$AUDIO_STT_MODEL" \
  -f "$AUDIO_PATH" \
  --word-timestamps \
  -o "$WORK/words.json"

diarize \
  -m "$AUDIO_MODELS/nemotron-3-diarization-q8_0.gguf" \
  -f "$AUDIO_PATH" \
  --no-denoise \
  -o "$WORK/diarization.json"
```

Merge `words.json` turns with `diarization.json` speaker spans into speaker-labeled transcript lines inside local `stage_a.py` (not shipped; see snippet below).

## Failure fallback ladder

Same pipeline. Advance only on Cohere 512-token cap, CTC alignment failure, or repetition loop:

1. Full file
2. 300s chunks
3. 60s chunks
4. 15s chunks
5. `faster-whisper` small (`Systran/faster-whisper-small`), CPU `int8` via `ctranslate2`, `word_timestamps=True`

`faster-whisper` is the rare last step, not a parallel primary path.

### Fallback venv (step 5 only)

```bash
python3 -m venv "$AUDIO_PIPELINE_VENV"
"$AUDIO_PIPELINE_VENV/bin/pip" install faster-whisper ctranslate2 av onnxruntime
```

Packages: `faster-whisper`, `ctranslate2`, `av`, `onnxruntime`. Pin nothing in this pack.

### `FW_MODEL` by hardware (fallback only)

| Hardware | `FW_MODEL` |
|---|---|
| Low RAM / slow CPU | `base` |
| Default laptop CPU | `small` |
| Strong CPU, more RAM | `medium` |
| High RAM, overnight batch | `large-v3` |

Fallback decode defaults: `compute_type=int8`, `beam_size=1`, `vad_filter=True`, `condition_on_previous_text=False`, `word_timestamps=True`.

## Wrapper

```bash
export AUDIO_PIPELINE_HOME="$HOME/audio-pipeline"
export AUDIO_MODELS="$HOME/models/audio"
export AUDIO_TRANSCRIBE_CLI="$HOME/bin/transcribe-cli"
export AUDIO_DIARIZE_CLI="$HOME/bin/diarize"
export AUDIO_STT_MODEL="<Cohere Transcribe 2.0 Nano Q8 GGUF basename>"
export AUDIO_PIPELINE_VENV="$HOME/venvs/faster-whisper/bin"
export WEBDAV_URL="https://files.example/remote.php/dav/files/USERNAME"
export WEBDAV_USER="USERNAME"
export WEBDAV_PASS_FILE="$HOME/audio-pipeline/webdav.pass"
export FW_MODEL=small
umask 077
chmod 600 "$WEBDAV_PASS_FILE"
life/audio-pipeline/scripts/run.sh
```

`run.sh` applies `umask 077` and `flock -n` on `$AUDIO_PIPELINE_HOME/run.lock`.

## WebDAV app-password

1. Create an app-password on the files host
2. Write it to `$WEBDAV_PASS_FILE` alone on one line
3. `chmod 600` that file
4. Point `WEBDAV_USER` / `WEBDAV_URL` at the same account

Zero retries on WebDAV failure (exit 2). Retries trip the host's brute-force throttle.

## `/Audio/skip.txt`

Fail-open list on the remote Audio folder:

```
# one filename or path per line
corrupt-take.m4a
Audio/ignore-me.wav
```

Blank lines and `#` comments are ignored. Listed files are skipped without editing Stage A.

## Local `stage_a.py` snippet

Ship under `$AUDIO_PIPELINE_HOME/stage_a.py`. Kept here (not as a committed `.py`) per [scripting-languages](../../../shared/scripting-languages.md).

Primary path calls the CLIs above, merges speaker labels, then scrubs. Fallback step 5 only:

```python
import os
from faster_whisper import WhisperModel

model = WhisperModel(
    os.environ.get("FW_MODEL", "Systran/faster-whisper-small"),
    device="cpu",
    compute_type="int8",
)
segments, info = model.transcribe(
    chunk_path,
    beam_size=1,
    vad_filter=True,
    condition_on_previous_text=False,
    word_timestamps=True,
)
text = "".join(segment.text for segment in segments)
```

Wire PROPFIND listing, `--settle-min`, `skip.txt`, the fallback ladder, temp-file delete-after-STT, `scrub.mjs`, and `pending/` writes around these calls. WebDAV failure → exit 2 with no retry loop.
