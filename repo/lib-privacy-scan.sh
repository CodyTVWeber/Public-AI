#!/usr/bin/env bash
BINARY_ALLOW_FILE="${BINARY_ALLOW_FILE:-.privacyallow-binaries}"
BINARY_EXT="${BINARY_EXT:-png|jpg|jpeg|gif|webp|pdf|zip|gz|ico|mov|mp4|docx|xlsx}"
SELF_EXCLUDE="${SELF_EXCLUDE:-^(repo/check-privacy\\.sh|repo/lib-privacy(-scan)?\\.sh|\\.privacyallow)$}"
KNOWN_TOKENS="${KNOWN_TOKENS:-(SHA|UTF|ISO|AES|RSA|HMAC|ECDSA|PBKDF|CRC|HTTP|TLS|SSL|IPV|IEEE|RFC|BCP|CVE|CWE|GPT|COVID|WCAG|UTC|GMT|PEP|JEP|ASCII|ISBN|ISSN|PDF|AC)-[0-9]+}"
STD_TOKENS="${STD_TOKENS:-${KNOWN_TOKENS/GPT|/}}"
CSS_UNITS="${CSS_UNITS:-(rem|em|px|vh|vw|vmin|vmax|ch|ex|pt|pc|cm|mm|in|fr|deg|ms|s|%)}"
CSS_UNITLESS="${CSS_UNITLESS:-(line-height|opacity|flex|flex-grow|flex-shrink|z-index|font-weight|order|zoom|scale|aspect-ratio|tab-size|orphans|widows)}"
CSS_VALUE="${CSS_VALUE:-([a-z-]+:[[:space:]]*-?[0-9]*\\.?[0-9]+${CSS_UNITS}|${CSS_UNITLESS}:[[:space:]]*-?[0-9]*\\.?[0-9]+)([^A-Za-z0-9]|\$)}"
run_mode() {
  case "$1" in
    content) section build_content content ;;
    paths) section build_paths paths ;;
    message) section build_message message ;;
    all|range)
      section build_content content
      section build_paths paths
      section build_binaries binaries
      [ "$1" != range ] || section build_range_messages message
      ;;
  esac
}
section() {
  : > "$CONTENT"; : > "$META"; : > "$ALLOWNUMS"
  TRAILERS=0
  ticket_re="$TICKET_RE"
  ticket_label="ticket id"
  "$1"
  scan "$2"
}
scan() {
  local suite
  [ -s "$CONTENT" ] || return 0
  mark_allowed
  while IFS= read -r suite; do
    run_suite "$suite"
  done < <(suites_for "$1")
}
run_suite() {
  case "$1" in
    binary) check "binary file: review by hand, then list it in $BINARY_ALLOW_FILE" '.' s ;;
    identity) identity_checks ;;
    version) version_checks ;;
    stack) stack_checks ;;
    secret) secret_checks ;;
  esac
}
suites_for() {
  case "$1" in
    binaries) printf '%s\n' binary ;;
    paths) printf '%s\n' identity version ;;
    *) printf '%s\n' identity version stack secret ;;
  esac
}
identity_checks() {
  run_rules \
    "employer name	${EMPLOYER_PATTERN}	i" \
    "local pattern	${LOCAL_PATTERN}	i" \
    "generic internal hostname	[a-z0-9.-]+\.(internal|corp)\b	i" \
    "${ticket_label}	${ticket_re}	s	$(or_join "$TICKET_EXEMPT" "$ALLOW_FILES_RE")	${KNOWN_TOKENS}" \
    "aws account id	\b[0-9]{12}\b	i" \
    "home directory path	/(Users|home)/[A-Za-z0-9._-]+/	i" \
    "email address	${EMAIL_RE}	i	${ALLOW_FILES_RE}" \
    "private ip address	\b(10\.[0-9]{1,3}|192\.168|172\.(1[6-9]|2[0-9]|3[01]))\.[0-9]{1,3}\.[0-9]{1,3}\b	i" \
    "git remote slug	git@[a-z0-9.-]+:[A-Za-z0-9._/-]+|https?://[a-z0-9.-]+/[A-Za-z0-9._-]+/[A-Za-z0-9._/-]+\.git\b	i" \
    "cloud resource arn	arn:aws[a-z-]*:[a-z0-9-]*:	i" \
    "phone number	(^|[^0-9])(\+?[0-9]{1,2}[ .-])?(\([0-9]{3}\)[ .-]?|[0-9]{3}[ .-])[0-9]{3}[ .-][0-9]{4}([^0-9]|$)	i" \
    "po box	\bP\.?[[:space:]]?O\.?[[:space:]]+Box[[:space:]]+[0-9]+	i" \
    "street address	\b[0-9]{1,6}[[:space:]]+([A-Z][a-z]+[[:space:]]+){1,3}(Street|St|Avenue|Ave|Road|Rd|Boulevard|Blvd|Lane|Ln|Drive|Dr|Court|Ct|Way|Place|Pl|Parkway|Pkwy|Highway|Hwy)\b	s" \
    "city state zip	,[[:space:]]*[A-Z]{2}[[:space:]]+[0-9]{5}(-[0-9]{4})?\b	s"
}
version_checks() {
  run_rules \
    "semver pin	\b[0-9]+\.[0-9]+\.[0-9]+\b	i	${VERSION_EXEMPT}" \
    "docker image tag	^[[:space:]]*(image|FROM)[[:space:]]*:?[[:space:]]*[a-z0-9./_-]+:[0-9]	i	${VERSION_EXEMPT}" \
    "image-tag style pin	[A-Za-z][A-Za-z0-9_./-]*:[0-9]+\.[0-9]+	i	${VERSION_EXEMPT}	${CSS_VALUE}" \
    "version element	<version>|\"version\"[[:space:]]*:	i	${VERSION_EXEMPT}" \
    "action version pin	@v[0-9]+	i	${VERSION_EXEMPT}" \
    "model version token	\b[a-z]+-[0-9]+\.[0-9]+\b	i	${VERSION_EXEMPT}	${STD_TOKENS}"
}
stack_checks() {
  run_rules \
    "stack clue: test or coverage skip, describe the step instead	skipTests|\.test\.skip|-x[[:space:]]+test\b|\b(jacoco|istanbul|simplecov|coverlet|kover)\b	i" \
    "stack clue: cloud provider env var, describe the step instead	\b(AWS|AZURE|ARM|GCP|GOOGLE_CLOUD|CLOUDSDK)_[A-Z0-9_]+\b	s"
}
secret_checks() {
  run_rules \
    "possible secret	(api[_-]?key|secret|passwd|password|token)[[:space:]]*[:=][[:space:]]*[\"'][^\"']{8,}	i" \
    "token-shaped secret	AKIA[0-9A-Z]{16}|gh[pousr]_[A-Za-z0-9]{30,}|glpat-[A-Za-z0-9_-]{20,}|xox[baprs]-[A-Za-z0-9-]{10,}	s" \
    "private key	BEGIN [A-Z ]*PRIVATE KEY	i"
}
run_rules() {
  local row
  for row in "$@"; do apply_rule_row "$row"; done
}
apply_rule_row() {
  local label pattern flag skip strip
  take_field "$1"; label="$_field"
  take_field "$_rest"; pattern="$_field"
  take_field "$_rest"; flag="$_field"
  take_field "$_rest"; skip="$_field"
  take_field "$_rest"; strip="$_field"
  CHECK_SKIP="$skip" CHECK_STRIP="$strip" check "$label" "$pattern" "$flag"
}
take_field() {
  local rest="$1"
  _field="${rest%%$'\t'*}"
  if [[ "$rest" == *$'\t'* ]]; then _rest="${rest#*$'\t'}"; else _rest=""; fi
}
check() {
  local label="$1" pattern="$2" flag="$3" skip="${CHECK_SKIP:-}" src hits opt="-nE"
  [ -z "$pattern" ] && return 0
  [ "$flag" = i ] && opt="-nEi"
  src="$(check_src "$label")"
  hits="$(grep $opt -e "$pattern" "$src" 2>/dev/null \
    | SKIP="$skip" awk -v m="$META" -v a="$ALLOWNUMS" '
        BEGIN { while ((getline l < m) > 0) meta[++nm] = l; while ((getline l < a) > 0) allowed[l] = 1; skip = ENVIRON["SKIP"] }
        { i = index($0, ":"); n = substr($0, 1, i - 1); text = substr($0, i + 1)
          if (n in allowed) next
          if (skip != "" && meta[n] ~ skip) next
          loc = (meta[n] == text) ? "path" : meta[n]
          print "    " loc ": " substr(text, 1, 160) }' \
    | head -8)"
  if [ -n "$hits" ]; then
    printf '\n  [%s]\n%s\n' "$label" "$hits"
    failed=1
  fi
}
check_src() {
  local src="$CONTENT" strip="${CHECK_STRIP:-}" label="$1"
  if [ -n "$strip" ]; then
    sed -E "s/$strip//g" "$CONTENT" > "$tmp/stripped"
    src="$tmp/stripped"
  fi
  if [ "$TRAILERS" = 1 ] && [ "$label" = "email address" ]; then
    awk '{ if (tolower($0) ~ /^(signed-off-by|co-authored-by):/) print ""; else print }' "$src" > "$tmp/notrailers"
    src="$tmp/notrailers"
  fi
  printf '%s' "$src"
}
mark_allowed() {
  [ -s "$ALLOW_FILE" ] || return 0
  grep -Ev "^[[:space:]]*(#|\$)|^$ALLOW_FILE_KEY[[:space:]]" "$ALLOW_FILE" > "$tmp/allow.re" || true
  [ -s "$tmp/allow.re" ] || return 0
  grep -nEf "$tmp/allow.re" "$CONTENT" 2>/dev/null | cut -d: -f1 > "$ALLOWNUMS" || true
}
resolve_range() {
  local base
  range=("$range_arg")
  if [ "$range_arg" = auto ]; then
    git rev-parse -q --verify HEAD > /dev/null 2>&1 || exit 0
    range=(-n1 HEAD)
    for base in '@{u}' "$(default_base_ref)" origin/main origin/master; do
      [ -n "$base" ] && git rev-parse -q --verify "$base" > /dev/null 2>&1 || continue
      range=("$base..HEAD")
      break
    done
  fi
  git rev-list "${range[@]}" > /dev/null 2>&1 || { echo "check-privacy: bad range: $range_arg" >&2; exit 3; }
  source_cmd=(git -c core.quotepath=off log "${range[@]}" --no-merges --format=)
}
collect_names() {
  local name
  while IFS= read -r -d '' name; do
    printf '%s' "$name" | grep -Eq "$SELF_EXCLUDE" && continue
    staged_names+=("$name")
  done < <(listing --name-only | sort -zu)
}
build_content() {
  [ "${#staged_names[@]}" -gt 0 ] || return 0
  "${source_cmd[@]}" -p -U0 --no-color --no-ext-diff --src-prefix=a/ --dst-prefix=b/ -- "${staged_names[@]}" \
    | CONTENT="$CONTENT" META="$META" awk '
      /^diff --git / { inhunk = 0; next }
      !inhunk && /^\+\+\+ / { f = $0; sub(/^\+\+\+ b\//, "", f); sub(/\t.*$/, "", f); next }
      /^@@ / { inhunk = 1; match($0, /\+[0-9]+/); ln = substr($0, RSTART + 1, RLENGTH - 1) + 0; next }
      inhunk && /^\+/ { print substr($0, 2) >> ENVIRON["CONTENT"]; print f ":" ln >> ENVIRON["META"]; ln++ }
    '
}
build_paths() {
  local name
  for name in "${staged_names[@]+"${staged_names[@]}"}"; do
    printf '%s\n' "$name" >> "$CONTENT"
    printf '%s\n' "$name" >> "$META"
  done
}
build_message() {
  use_message_ticket_check
  awk '{ if ($0 ~ /^#/) print ""; else print }' "$msgfile" > "$CONTENT"
  awk '{ print "message:" NR }' "$CONTENT" > "$META"
}
build_range_messages() {
  local sha
  use_message_ticket_check
  while IFS= read -r sha; do
    git show -s --format=%B "$sha" | awk -v id="${sha:0:7}" -v c="$CONTENT" -v m="$META" '{ print >> c; print "commit " id ":" NR >> m }'
  done < <(git rev-list "${range[@]}")
}
use_message_ticket_check() {
  TRAILERS=1
  ticket_re="$MESSAGE_TICKET_RE"
  ticket_label="$MESSAGE_TICKET_LABEL"
}
build_binaries() {
  local rec added path
  while IFS= read -r -d '' rec; do
    rec="${rec#$'\n'}"
    added="${rec%%$'\t'*}"
    path="${rec#*$'\t'}"
    path="${path#*$'\t'}"
    is_binary "$added" "$path" || continue
    [ -f "$BINARY_ALLOW_FILE" ] && grep -Fxq -e "$path" "$BINARY_ALLOW_FILE" && continue
    printf '%s\n' "$path" | tee -a "$CONTENT" >> "$META"
  done < <(listing --numstat)
}
is_binary() {
  local added="$1" path="$2" ext
  [ "$added" = "-" ] && return 0
  case "$path" in *.*) ;; *) return 1 ;; esac
  ext="$(printf '%s' "${path##*.}" | tr '[:upper:]' '[:lower:]')"
  printf '%s' "$ext" | grep -Eq "^($BINARY_EXT)$"
}
listing() {
  "${source_cmd[@]}" --no-renames --diff-filter=ACMR -z "$@"
}
