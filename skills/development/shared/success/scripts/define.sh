#!/usr/bin/env bash
set -euo pipefail

here="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
defs="$here/definitions.json"

usage() {
  cat <<'USAGE'
Usage: define.sh --type TYPE --where WHERE [-h|--help]

Types: ui, database, backend, client, edge
Where: local, deployed

Prints JSON predicate for verify or monitor sub-skills.
USAGE
}

main() {
  parse_args "$@"
  validate
  emit
}

parse_args() {
  type=""; where=""
  while [ $# -gt 0 ]; do
    case "$1" in
      -h|--help) usage; exit 0 ;;
      --type)
        [ $# -ge 2 ] || die_usage "missing value for --type"
        case "$2" in -*) die_usage "missing value for --type" ;; esac
        type="$2"; shift 2 ;;
      --where)
        [ $# -ge 2 ] || die_usage "missing value for --where"
        case "$2" in -*) die_usage "missing value for --where" ;; esac
        where="$2"; shift 2 ;;
      -*) die_usage "unknown flag: $1" ;;
      *) die_usage "extra argument: $1" ;;
    esac
  done
  [ -n "$type" ] && [ -n "$where" ] || die_usage "missing --type or --where"
}

validate() {
  case "$type" in ui|database|backend|client|edge) ;; *) die_usage "unknown type: $type" ;; esac
  case "$where" in local|deployed) ;; *) die_usage "unknown where: $where" ;; esac
}

emit() {
  jq -n \
    --arg type "$type" \
    --arg where "$where" \
    --slurpfile d "$defs" \
    '($d[0].types[$type]) as $t
    | ($t.where[$where]) as $w
    | {type: $type, where: $where, status: $t.status, route: $w.route,
       evidence: $w.evidence, cross_layer: $d[0].cross_layer}
    | if $t.status == "defined" then . + {success: $t.success} else . end
    | if $t.status == "noted" then . + {note: $t.note} else . end
    | if $w | has("steps") then . + {steps: $w.steps} else . end
    | if $w | has("read_only") then . + {read_only: $w.read_only} else . end
    | if $w | has("trace_id") then . + {trace_id: $w.trace_id} else . end'
}

die_usage() {
  printf 'define: %s\n' "$1" >&2
  exit 2
}

main "$@"