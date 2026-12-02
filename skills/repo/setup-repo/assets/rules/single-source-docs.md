# Single-source docs

One fact, one owner file. Every other doc links to it.

## Owners

| Kind | Owner |
|---|---|
| Open questions | One file per topic, e.g. `docs/<topic>/open-questions.md` |
| Glossary | One file per topic; term and meaning once ([glossary-overloaded-terms](glossary-overloaded-terms.md)) |
| Decisions | One file per topic; others link the decision, never restate it |
| Anything else | The doc whose subject it is |

- Copy nothing: a spec, ADR, glossary entry, or question quoted into a second doc is a finding
- Link to the owner and add only what is new there
- Name owners in `.doc-dry.json` `owners`: heading → glob. A heading of that name outside the glob is a finding
- Html and markdown count the same: tags, front matter, fences, and link URLs are ignored

## Enforcement

- `scripts/lint/check-doc-dry.mjs`: Node, no dependencies
  - Flags a run of `k` words (default 12) shared by two docs or repeated in one, after case and punctuation fold
  - Flags an owned heading outside its owner
  - Config: `.doc-dry.json` `{"owners": {}, "ignore": [], "k": 12}`
- Runs: git `pre-commit` (`--staged`), PostToolUse on `.md` / `.html` edits (`--hook`), any time as `check-doc-dry.mjs <dir>`
- Staged and hook runs report only findings on changed lines
- Intended copy: `<!-- dry-ok: reason -->` in the paragraph, or alone above it. No reason, no effect
- Mirrors kept byte-identical by `check-copies.sh`: list under `ignore`

## Limits

- Exact words only. Same fact in different words passes the script
- Review flags paraphrases ([review-code-quality](../skills/development/review/review-code-quality/review-code-quality.md))
- Runs under `k` words never match; lower `k` for shorter copies
