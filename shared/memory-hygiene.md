# Memory hygiene

Compacting or pruning an agent's persistent memory (one-fact files plus an index).

- "Compact memories" / "prune memories" means the memory files, not the host `/compact`. Unsure → flag the reading in one line, then proceed

## Cleanup kinds

Kinds: memory files · AI files (bots and other AI files) · short-lived rules

- Memory files: compact or prune per Order and Delete or merge
- Short-lived rules: when an occasion ends, delete its one-off or short-time rules
- Periodically check for anything irrelevant (including those rules) and remove it

## Order

1. Read every body first (skip frontmatter). Group by topic
2. Write each merged file; keep the strictest rule, every date, and every user-stated exception
3. Delete sources only after the merged file exists
4. List all `[[links]]` in the dir (`grep -o`); repoint links to deleted names at the merged file; drop self-links
5. Rewrite the index last: one line per file, each file listed once, no line without a file (compare `ls` to the index)

## Delete or merge

| Case | Do |
| --- | --- |
| A shared rule or repo doc already records it | Delete |
| Same topic, same trigger (git hygiene, host tooling) | Merge into one file |
| Dated incident or user-stated exception | Keep, in the merged file's Why |
| Merged text conflicts with a shared rule | Keep the user's statement; flag the conflict in the report |
| Stale, wrong, or about finished work | Delete |

## Mechanics

- macOS BSD `sed`: `-i ''`, no `1,/re/` ranges; use `awk` for body dumps
- Overwriting a file needs a prior read of it
- Unindexed files are index drift: add or delete, never leave
- Report: file count before and after, merges, deletions, flagged conflicts

## Enforcement

- Agent judgment. No script
