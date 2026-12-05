#!/usr/bin/env bash
set -uo pipefail
here="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
. "$here/cc-lib.sh"
new_tmp

fx Walk.ts <<'FIX'
export function city(order) {
  return order.customer.address.city;
}
FIX
expect_rule "three property hops" Walk.ts train-wreck
assert_eq "train-wreck is a warning" "warn" "$(severity_of Walk.ts train-wreck)"

fx Short.ts <<'FIX'
export function city(order) {
  return order.customer.city;
}
FIX
expect_no_rule "two hops stay review" Short.ts train-wreck

fx Opt.ts <<'FIX'
export function city(order) {
  return order?.customer?.address?.city;
}
FIX
expect_rule "optional chain" Opt.ts train-wreck

fx Lines.ts <<'FIX'
export function city(order) {
  return order.customer
    .address
    .city;
}
FIX
expect_rule "hops continued across lines" Lines.ts train-wreck

fx Getters.kt <<'FIX'
fun city(order: Order): String {
    return order.getB().getC().getD()
}
FIX
expect_rule "empty getter chain" Getters.kt train-wreck
expect_no_rule "three empty calls are not a long chain" Getters.kt long-chain

fx Calls.ts <<'FIX'
export function parse(items) {
  return items.map(fn).filter(fn).join();
}
FIX
expect_no_rule "calls with arguments are not a walk" Calls.ts train-wreck

fx Split.ts <<'FIX'
export function mix(order, other) {
  return order.customer + other.a.b.c.d;
}
FIX
expect_rule "the long walk still counts" Split.ts train-wreck

fx Index.ts <<'FIX'
export function city(order) {
  return order.items[0].address.city;
}
FIX
expect_rule "an index does not break the walk" Index.ts train-wreck

fx Name.java <<'FIX'
class Name {
    java.util.logging.Logger log;
}
FIX
expect_no_rule "a namespace is not a walk" Name.java train-wreck

fx Imported.ts <<'FIX'
import com.example.foo.Bar;
export const ready = 1;
FIX
expect_no_rule "import lines are skipped" Imported.ts train-wreck

fx Shell.sh <<'FIX'
echo order.customer.address.city
FIX
expect_no_rule "shell is skipped" Shell.sh train-wreck

fx Walk.test.ts <<'FIX'
export function city(order) {
  return order.customer.address.city;
}
FIX
expect_no_rule "tests are skipped" Walk.test.ts train-wreck

fx Global.py <<'FIX'
def set_cache(value):
    global cache
    cache = value
FIX
expect_rule "python global" Global.py mutable-global
assert_eq "mutable-global is a warning" "warn" "$(severity_of Global.py mutable-global)"

fx Local.py <<'FIX'
def set_cache(value):
    cache = value
    return cache
FIX
expect_no_rule "a local assignment is not global" Local.py mutable-global

fx Bind.ts <<'FIX'
let cache = null;

export function setCache(value) {
  cache = value;
}
FIX
expect_rule "module let assigned again" Bind.ts mutable-global

fx Const.ts <<'FIX'
const cache = null;

export function readCache() {
  return cache;
}
FIX
expect_no_rule "const is not a writable cell" Const.ts mutable-global

fx Once.ts <<'FIX'
let cache = null;
export const ready = cache;
FIX
expect_no_rule "a let that is never assigned again" Once.ts mutable-global

fx Loop.ts <<'FIX'
export function fill(items) {
  for (let i = 0; i < items.length; i++) {
    items[i] = i;
  }
}
FIX
expect_no_rule "a for-loop let is local" Loop.ts mutable-global

fx FileVar.kt <<'FIX'
var cache = ""

class User {
    var name = ""
}
FIX
expect_rule "file-level var" FileVar.kt mutable-global
lines="$("$CQ" --all-lines "$TMPROOT/FileVar.kt" 2>/dev/null | jq -r '[.findings[] | select(.rule=="mutable-global") | .line] | join(",")')"
assert_eq "class var is the object's own cell" "1" "$lines"

fx Static.java <<'FIX'
class Cache {
    public static int count = 0;
    public static final int cap = 1;
    private int local = 0;
    public static void main(String[] args) {
        count = 1;
    }
}
FIX
expect_rule "static field" Static.java mutable-global
lines="$("$CQ" --all-lines "$TMPROOT/Static.java" 2>/dev/null | jq -r '[.findings[] | select(.rule=="mutable-global") | .line] | join(",")')"
assert_eq "only the writable static" "2" "$lines"

fx Box.java <<'FIX'
class Box {
    public static Map<String, Integer> cache = new HashMap<>();
}
FIX
expect_rule "generic static field" Box.java mutable-global

finish
