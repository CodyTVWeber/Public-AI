# Docs: current or historical

Every doc is one kind. Pick at creation; never mix. The filename stays `docs-current-or-dated.md`. Elsewhere, "Dated" means Historical.

| Kind | Describes | Name | Edited later? |
| --- | --- | --- | --- |
| **Historical** | True at one point in time | `YYYY-MM-DD-<slug>.md`, a `YYYY-MM-DD` folder, or `doc-<n>.md` | No. Typos only. Supersession is another historical doc |
| **Current** | True today | Stable name: `architecture.md`, `README.md` | Yes. Rewrite in place |

Default: **Current**. History, decisions, postmortems, meeting notes, reviews, benchmarks, migration records: **Historical**. A file under `docs/plans/` is the live plan and stays editable.

## Code before a doc

Code wins. Self-documentation is absolute ([ban-comments](ban-comments.md)): err toward another name, constant, function, or test.

A doc is for what code cannot hold. Third-party service config is the usual case: console settings, webhook URLs, sender ids (email or SMS provider). Point at the code that calls the service. No doc for a finished bug fix, feature, or one-time task: code and git history are the record.

## Scripts

Two kinds. Standing scripts live in `scripts/` and stay relevant; remove them when they are not. One-off scripts, including one-off data scripts, live in dated historical folders, kept apart so they can be removed. One-off experiments, backfills, and repairs carry `YYYY-MM-DD` in the path or name. Standing tooling is undated ([file-naming](file-naming.md)).

## Current docs

- Present tense. No historical commentary. The system as it is
- Banned: time-relative words. `now`, `new`, `old`, `previously`, `no longer`, `used to`, `recently`, `currently`, `soon`, `legacy`, `deprecated in favor of`, `as of v…`, `was changed`, `we switched`, `after the migration`
- Rewrite the sentence. No appends, no strikethrough
- Prior state belongs in a historical doc, linked from here
- A resolved gap, question, or TODO is deleted, not marked resolved. Its answer becomes one fact on the entity it describes; evidence is a link
- Stale is wrong. On each edit, check claims against the code. Delete a stale sentence; do not annotate it

## Historical docs

- Accurate at their id. Written as of that id. No hindsight
- Date: file `YYYY-MM-DD-<slug>.md`, or any path segment `YYYY-MM-DD`. First lines `Date: YYYY-MM-DD` match that date. `Supersedes:` when replacing one
- Id: `doc-<n>.md`, n a positive integer, no leading zero. Higher n is later. Walk n, n−1, … backward. First lines `Id: n`
- The superseded file stays. Other docs link it as evidence, not as current truth

## Choosing

Trust it today → Current. A moment, decision, or event → Historical. Both → Current states the fact and links the record. Code can say it → no doc.

## Enforcement

- `lint-docs.sh [BASE]` fails time-relative wording on changed Current docs, and an edit past whitespace, a delete, or a bad header on a Historical doc. `docs/plans/` is Current for this check
- Review: a Current doc that reads like a changelog, or a claim the code contradicts, is a finding