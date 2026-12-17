# Avoid approval-prompting commands

Each command below needs a manual approval prompt (read-only or not), so the user has to babysit. Use the alternative; fall back only when none applies, and say why. Applies to delegated agents too: put this rule in their prompt.

| Command | Prefer |
|---|---|
| `xargs` | `grep -r` / `rg` / `git grep` · `find … -exec cmd {} +` · `for`/`while read -r` loops · `cmd $(list)` or arrays · git pathspecs (`git add/rm/diff -- <paths>`, `git ls-files`) · one combined command over many small ones |
| `tar` | Repo state: `git clone --local <src> <dir>` (+ `git checkout <ref>`) · one file at a ref: `git show <ref>:<path>` · plain copies: `cp -R` (`-p` keeps modes) |
| `unzip` / `jar tf` | List or read one entry: `python3 -I -c` with `zipfile` (read-only; `namelist()` lists) · checking a build's contents: grep the build output dir (`target/classes`, `dist`) instead of the jar · library source: repo docs or upstream source. `javap -cp` only for class inspection |
| `curl` / `wget` | Forge uploads: the forge CLI's API command · port readiness: `nc -z localhost <port>` or `fetch()` in the script · other HTTP: stdlib (`python3 -I` + `urllib`) inside a script, or stop and ask |
| `kill` / `pkill` / `killall` | Host background-task stop · timeouts / one-shot flags / test runners · project stop scripts · pick a free port instead of killing its holder |
| `nohup` | Long job: the host's `run_in_background` on the Bash call (no `&`, no `nohup`) · short job: run in the foreground with `timeout` set on the call · redirect output yourself (`cmd > /tmp/x.log 2>&1`) when a log is needed |
| `env` / `printenv` | Inline vars: `VAR=val cmd` · multiple: `export A=x B=y && cmd` in the same call · read a var: `echo "$NAME"` · check set: `[ -n "$NAME" ] && echo set` (never dump the environment: leaks secrets) |
| `source` / `.` | Script that needs vars: a wrapper that sets them and `exec`s the command (`run-env.sh cmd`) · few vars: `VAR=val cmd` or `export A=x && cmd` in the same call · values in a file: pass the path as an argument or read one key with `grep` |
| `snap` (also as a name) | Never name a shell function, alias, script, or variable used as a command `snap`: the checker reads it as the package manager. Use a full word: `snapshot_mr`, `mr-snapshot.sh` |

## Names that shadow commands

- A function, alias, or script named like a prompting command (`snap`, `kill`, `env`, `tar`) prompts as that command. Pick a distinct verb-noun name

## Hard limits (even when the command is allowed)

- Never extract untrusted archives except into their own empty dir; run no interpreter inside it
- Never feed `xargs` a destructive command (`rm`, `kill`, `git clean`) from an unreviewed list; pair `-print0` with `-0`
- Never kill a process you did not start
- Legit fallbacks: a vendor archive the user asked for, a list beyond ARG_MAX

## HTTP without curl

Default: no `curl`/`wget` in your own commands. Pick the first that fits:

| Need | Use |
|---|---|
| Is the port up | `nc -z localhost <port>` |
| GET a local or TEST URL, status + body | `python3 -I -c` with `urllib.request` (print status, headers, body; pass the URL as an argument) |
| Browser-visible behavior | `ui-capture.mjs URL --out DIR [--steps FILE]` (no install) · `node -e "fetch(...)"` |
| Forge or Jira API | `glab api` / the MCP tool, never raw HTTP |
| Download a file | Stop and ask; never `curl \| sh` |

- Scripts committed to the repo (`try-it.sh`) may use `curl`; running them is fine
- A fallback to `curl` needs one line saying why no row above fits
- Never print tokens, cookies, or keys from a response; redact before showing
