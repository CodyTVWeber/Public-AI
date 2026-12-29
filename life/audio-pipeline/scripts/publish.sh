#!/usr/bin/env bash
set -euo pipefail

usage() {
  cat <<'USAGE'
Usage: publish.sh DRAFT.md
Stage B publish: safety-net re-scrub, no-overwrite WebDAV PUT, local archive.
Env:
  AUDIO_PIPELINE_HOME   work dir (pending/, published/, state.json)
  WEBDAV_URL            base URL ending at /remote.php/dav/files/<user>
  WEBDAV_USER           app-password user
  WEBDAV_PASS_FILE      path to app-password file (chmod 600)
  WEBDAV_TRANSCRIPTS    remote folder under user (default Audio/Transcripts)
Exit: 0 ok, 1 failure, 2 WebDAV/usage abort, 4 remote already exists (skip).
USAGE
}

case "${1:-}" in -h|--help) usage; exit 0 ;; esac
[ $# -eq 1 ] || { usage >&2; exit 2; }
draft=$1
[ -f "$draft" ] || { echo "publish.sh: missing draft: $draft" >&2; exit 2; }

: "${AUDIO_PIPELINE_HOME:?set AUDIO_PIPELINE_HOME}"
: "${WEBDAV_URL:?set WEBDAV_URL}"
: "${WEBDAV_USER:?set WEBDAV_USER}"
: "${WEBDAV_PASS_FILE:?set WEBDAV_PASS_FILE}"

WEBDAV_TRANSCRIPTS="${WEBDAV_TRANSCRIPTS:-Audio/Transcripts}"
pass=$(cat "$WEBDAV_PASS_FILE")
here=$(cd "$(dirname "$0")" && pwd)
month=$(date -u +%Y-%m)
base=$(basename "$draft")
remote_dir="${WEBDAV_URL%/}/${WEBDAV_TRANSCRIPTS}/${month}"
remote_url="${remote_dir}/${base}"
local_dir="${AUDIO_PIPELINE_HOME}/published/${month}"

scrubbed=$(mktemp)
trap 'rm -f "$scrubbed"' EXIT
node "$here/scrub.mjs" "$draft" >"$scrubbed"

status=$(curl -sS -o /dev/null -w '%{http_code}' -u "${WEBDAV_USER}:${pass}" -X PROPFIND "$remote_url" || true)
case "$status" in
  200|207)
    echo "publish.sh: remote exists, skip: $remote_url" >&2
    exit 4
    ;;
  404) ;;
  *)
    echo "publish.sh: WebDAV PROPFIND failed ($status)" >&2
    exit 2
    ;;
esac

mkdir -p "$local_dir"
curl -sS -f -u "${WEBDAV_USER}:${pass}" -X MKCOL "$remote_dir" >/dev/null 2>&1 || true
if ! curl -sS -f -u "${WEBDAV_USER}:${pass}" -T "$scrubbed" "$remote_url"; then
  echo "publish.sh: WebDAV PUT failed" >&2
  exit 2
fi

cp "$scrubbed" "${local_dir}/${base}"
echo "publish.sh: published ${month}/${base}"
