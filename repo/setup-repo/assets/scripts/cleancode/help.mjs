export const USAGE = `usage: code-quality-check.sh [-h]
                          [--staged | --changed [BASE] | --range BASE..HEAD | --list-rules]
                          [--all-lines]
                          [FILE ...]
`;

const DESCRIPTION = "Deterministic clean-code checks on the lines you changed.";

const OPTIONS = `positional arguments:
  FILE

options:
  -h, --help            show this help message and exit
  --staged
  --changed [BASE]
  --range BASE..HEAD
  --list-rules
  --all-lines
`;

const EPILOG = `
Findings count only on lines changed vs HEAD (the whole file when it is new or untracked), so
existing debt stays silent. A function is touched when any of its lines changed.

Modes: FILE... | --staged | --changed [BASE] | --range BASE..HEAD | --list-rules
  --staged       index vs HEAD, reading staged content
  --changed      working tree and untracked files vs BASE (default HEAD); manual and CI use
  --range        committed changes only, reading the text at the end ref: no working tree, no
                 untracked files; BASE..END or BASE...END (merge base), END defaults to HEAD;
                 BASE may be a tree such as the empty tree; push gates call this
  --all-lines    audit mode: every line of FILE..., or every tracked file when FILE is omitted
  --list-rules   print the rule catalog as JSON

Env thresholds (defaults from rules/clean-code.md):
  CC_FUNC_SIZE=a|b|c (default b) or repo-root .func-size with a line size: a|b|c
    a  warn 40  error 80
    b  warn 20  error 40  (default)
    c  warn 50  error 100
  CC_FUNC_WARN / CC_FUNC_ERROR override the chosen profile
  CC_PARAMS_ERROR=4 CC_NEST_WARN=3 CC_NEST_ERROR=4
  CC_FILE_WARN=200 CC_FILE_ERROR=400 (only when the change grows the file)
  function-order (warn): a caller sits below its callee, or a private helper sits above a public function
  in the same block, or a Kotlin companion object sits above the functions of its class (cycles skipped). guard-clause (warn): one if with no else holds the whole body once
  the function reaches 8 logic lines (Python and brace languages). long-chain (warn): 4+ calls, or 3+ transform calls (map, filter,
  flatMap, distinct, sorted, ...) next to other statements, chained in one expression outside tests. repository-naming (warn): a Kotlin or Java *Repository in a file that uses an
  HTTP or Feign client. train-wreck (warn): 3+ member hops in one expression (a.b.c.d or a.getB().getC().getD()) outside tests and shell;
  a namespace whose last hop is PascalCase, earlier hops are single lowercase words, and which has no call, is skipped.
  mutable-global (warn): a Python global or nonlocal, a JavaScript module let or var assigned on another line, a Kotlin or Scala
  file-level var, or a Java static field that is not final.
  Python docstrings on a module, class or function are warnings (docstring); a free-floating string used
  as a comment is an error. Parameter mutation through res, req, ctx, event, self, this or
  ref.current is a warning; any other parameter mutation is an error.
  CC_DISABLE=rule,rule@ext+ext skips named rules (optionally only for extensions); CC_SKIP=1 or CLEAN_CODE_SKIP=1 skips the run
  Optional exclude globs: .ai/clean-code.json or shared/clean-code.json key exclude (string array)

Output: JSON {findings:[{file,line,rule,severity,message,fix_hint}],summary} on stdout, human text on
stderr.
Exit: 0 clean (warnings allowed), 1 errors found, 2 usage, 3 precondition (not a git repo, bad BASE).
Agent hook wiring: adapters/ beside this directory (Claude: adapters/claude/code-quality-check.sh --hook | --stop-hook).
`;

export const HELP = `${USAGE}\n${DESCRIPTION}\n\n${OPTIONS}\n${EPILOG}`;
