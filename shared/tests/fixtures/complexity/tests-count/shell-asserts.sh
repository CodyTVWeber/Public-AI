#!/usr/bin/env bash
assert_eq "one" "a" "a"
assert_rc "two" 0 0
assert_contains "three" "abc" "b"
run_test "four"
