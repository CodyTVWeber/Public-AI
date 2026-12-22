#!/usr/bin/env bash
set -euo pipefail

usage() {
  cat <<'USAGE'
Usage: run.sh
Stage A wrapper: umask 077, single-flight flock, local STT+diarize then scrub.
Primary: transcribe-cli (Cohere Transcribe 2.0 Nano Q8) + diarize (Nemotron-3 Q8).
Fallback ladder ends at faster-whisper small (int8) for rare chunks only.
Env:
  AUDIO_PIPELINE_HOME     work dir (state.json, pending/, lock)
  AUDIO_MODELS            GGUF model directory
  AUDIO_TRANSCRIBE_CLI    path to transcribe-cli
  AUDIO_DIARIZE_CLI       path to parakeet.cpp diarize
  AUDIO_STT_MODEL         Cohere Transcribe 2.0 Nano Q8 GGUF basename (required)
  AUDIO_DIARIZE_MODEL     Nemotron GGUF filename (default nemotron-3-diarization-q8_0.gguf)
  AUDIO_PIPELINE_VENV     faster-whisper venv bin dir (fallback step only)
  FW_MODEL                base|small|medium|large-v3 (fallback; default small)
  WEBDAV_URL              base URL ending at /remote.php/dav/files/<user>
  WEBDAV_USER             app-password user
  WEBDAV_PASS_FILE        path to app-password file (chmod 600)
  SETTLE_MIN              mtime settle minutes (default 60)
Exit: 0 ok, 1 failure, 2 WebDAV/usage abort (no retries).
USAGE
}

case "${1:-}" in -h|--help) usage; exit 0 ;; esac
[ $# -eq 0 ] || { usage >&2; exit 2; }

: "${AUDIO_PIPELINE_HOME:?set AUDIO_PIPELINE_HOME}"
: "${AUDIO_MODELS:?set AUDIO_MODELS}"
: "${AUDIO_TRANSCRIBE_CLI:?set AUDIO_TRANSCRIBE_CLI}"
: "${AUDIO_DIARIZE_CLI:?set AUDIO_DIARIZE_CLI}"
: "${AUDIO_STT_MODEL:?set AUDIO_STT_MODEL to the Cohere Transcribe 2.0 Nano Q8 GGUF basename}"
: "${AUDIO_PIPELINE_VENV:?set AUDIO_PIPELINE_VENV}"
: "${WEBDAV_URL:?set WEBDAV_URL}"
: "${WEBDAV_USER:?set WEBDAV_USER}"
: "${WEBDAV_PASS_FILE:?set WEBDAV_PASS_FILE}"

AUDIO_DIARIZE_MODEL="${AUDIO_DIARIZE_MODEL:-nemotron-3-diarization-q8_0.gguf}"
FW_MODEL="${FW_MODEL:-small}"
SETTLE_MIN="${SETTLE_MIN:-60}"
LOCK_FILE="${AUDIO_PIPELINE_HOME}/run.lock"
STAGE_A="${AUDIO_PIPELINE_HOME}/stage_a.py"

umask 077
mkdir -p "$AUDIO_PIPELINE_HOME"
exec 9>"$LOCK_FILE"
if ! flock -n 9; then
  echo "run.sh: another run holds $LOCK_FILE" >&2
  exit 1
fi

"$AUDIO_PIPELINE_VENV/python" "$STAGE_A" \
  --home "$AUDIO_PIPELINE_HOME" \
  --models-dir "$AUDIO_MODELS" \
  --transcribe-cli "$AUDIO_TRANSCRIBE_CLI" \
  --diarize-cli "$AUDIO_DIARIZE_CLI" \
  --stt-model "$AUDIO_STT_MODEL" \
  --diarize-model "$AUDIO_DIARIZE_MODEL" \
  --fw-venv "$AUDIO_PIPELINE_VENV" \
  --fw-model "$FW_MODEL" \
  --settle-min "$SETTLE_MIN" \
  --webdav-url "$WEBDAV_URL" \
  --webdav-user "$WEBDAV_USER" \
  --webdav-pass-file "$WEBDAV_PASS_FILE"
