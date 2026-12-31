#!/usr/bin/env bash
set -euo pipefail

here="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
root="${RELEASE_PIPELINE_ROOT:-$(pwd)}"

usage() {
  cat <<'EOF'
Usage: release-pipeline.sh <command> [args]
Commands: config-check checks lint-shell lint-clean-code lint-docs import-cycles complexity architecture stability release-age npm-audit db-ephemeral db-checksums db-migrate db-checks verify-structure promote staging-deploy staging-tests approval-check gate bypass-audit pre-deploy-report auto-deploy runner-audit packet packet-check rollback monitor rehearse exec-guard commission pin-check production-deploy
lint-shell [--include-untracked] [path...]  (default: git-tracked *.sh; --include-untracked walks the working tree)
EOF
}

cmd="${1:-}"
[ -n "$cmd" ] || { usage >&2; exit 2; }
shift || true

case "$cmd" in
  -h|--help) usage; exit 0 ;;
  config-check) node "$here/config-check.mjs" "$root" "$@" ;;
  checks|lint-shell|lint-clean-code|lint-docs|import-cycles|complexity|architecture|stability|release-age|npm-audit|db-ephemeral)
    node "$here/checks.mjs" "$root" "$cmd" "$@"
    ;;
  db-checksums|db-migrate|db-checks|verify-structure)
    node "$here/database.mjs" "$root" "$cmd" "$@"
    ;;
  promote|staging-deploy|staging-tests)
    node "$here/staging.mjs" "$root" "$cmd" "$@"
    ;;
  approval-check)
    node "$here/approval.mjs" "$root" "$cmd" "$@"
    ;;
  gate|bypass-audit)
    node "$here/gate.mjs" "$root" "$cmd" "$@"
    ;;
  pre-deploy-report|auto-deploy)
    node "$here/report.mjs" "$root" "$cmd" "$@"
    ;;
  runner-audit)
    node "$here/runners.mjs" "$root" "$cmd"
    ;;
  packet|packet-check|rollback|monitor|rehearse)
    node "$here/packet.mjs" "$root" "$cmd" "$@"
    ;;
  exec-guard|commission)
    node "$here/guard.mjs" "$root" "$cmd" "$@"
    ;;
  pin-check|production-deploy)
    node "$here/production.mjs" "$root" "$cmd" "$@"
    ;;
  *) usage >&2; exit 2 ;;
esac
