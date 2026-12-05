#!/usr/bin/env bash

REMOTE_PROBE_SECONDS=3

remote_ref_exists() {
  git rev-parse --verify --quiet "refs/remotes/origin/$1" >/dev/null 2>&1
}

origin_head_branch() {
  local ref
  ref="$(git symbolic-ref --quiet --short refs/remotes/origin/HEAD 2>/dev/null)" || return 0
  printf '%s' "${ref#origin/}"
}

remote_head_branch() {
  GIT_TERMINAL_PROMPT=0 GIT_SSH_COMMAND="${GIT_SSH_COMMAND:-ssh -o BatchMode=yes -o ConnectTimeout=$REMOTE_PROBE_SECONDS}" \
    git -c http.lowSpeedLimit=1000 -c http.lowSpeedTime="$REMOTE_PROBE_SECONDS" \
    ls-remote --symref origin HEAD 2>/dev/null \
    | awk '/^ref:/ { sub("refs/heads/", "", $2); print $2; exit }'
}

conventional_branch() {
  local name
  for name in main master; do
    remote_ref_exists "$name" && { printf '%s' "$name"; return; }
  done
}

default_branch() {
  local head conventional remote
  head="$(origin_head_branch)"
  case "$head" in main|master) printf '%s' "$head"; return ;; esac
  conventional="$(conventional_branch)"
  [ -n "$head" ] && [ -n "$conventional" ] && remote="$(remote_head_branch)"
  [ -n "${remote:-}" ] && remote_ref_exists "$remote" && { printf '%s' "$remote"; return; }
  printf '%s' "${conventional:-$head}"
}

default_base_ref() {
  local branch
  branch="$(default_branch)"
  [ -n "$branch" ] && printf 'origin/%s' "$branch"
}
