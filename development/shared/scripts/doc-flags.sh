. "$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd -P)/md-fields.sh"

flag_fill_in() {
  if grep -q '{{' "$file"; then
    errors+=("placeholder: fill-in left")
  fi
}

flag_unconfirmed() {
  local who
  who="$(md_line "$file" "Confirmed by")"
  if [ -z "$who" ] || [ "$who" = "none" ]; then
    errors+=("confirmed: Confirmed by: names nobody")
  fi
}
