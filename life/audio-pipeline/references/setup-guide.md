# Audio pipeline setup

Local CPU STT + WebDAV env for Stage A. No cloud STT.

## Venv

```bash
python3 -m venv "$AUDIO_PIPELINE_VENV"
"$AUDIO_PIPELINE_VENV/bin/pip" install faster-whisper ctranslate2 av onnxruntime
```

Packages: `faster-whisper`, `ctranslate2`, `av`, `onnxruntime`. Pin nothing in this pack.

## `FW_MODEL` by hardware

| Hardware | `FW_MODEL` |
|---|---|
| Low RAM / slow CPU | `base` |
| Default laptop CPU | `small` |
| Strong CPU, more RAM | `medium` |
| High RAM, overnight batch | `large-v3` |

Default in `run.sh`: `small` with `compute_type=int8`, `beam_size=1`, `vad_filter=True`, `condition_on_previous_text=False`.

## Wrapper

```bash
export AUDIO_PIPELINE_HOME="$HOME/audio-pipeline"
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

Ship this beside the venv under `$AUDIO_PIPELINE_HOME/stage_a.py`. Kept here (not as a committed `.py`) per [scripting-languages](../../../shared/scripting-languages.md).

```python
import os
from faster_whisper import WhisperModel

model = WhisperModel(
    os.environ.get("FW_MODEL", "small"),
    device="cpu",
    compute_type="int8",
)
segments, info = model.transcribe(
    audio_path,
    beam_size=1,
    vad_filter=True,
    condition_on_previous_text=False,
)
text = "".join(segment.text for segment in segments)
```

Wire PROPFIND listing, `--settle-min`, `skip.txt`, temp-file delete-after-STT, `scrub.mjs`, and `pending/` writes around this call. WebDAV failure → exit 2 with no retry loop.
