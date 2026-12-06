md_prose() {
  awk '/^```/{f=!f; print ""; next} f{print ""; next} {print}' "$1"
}

md_line() {
  sed -n "s/^$2:[[:space:]]*//p" "$1" | head -n 1
}

md_cell() {
  awk -F'|' -v n="$1" '{gsub(/^ +| +$/, "", $n); print $n}'
}
