# Fingerprint

One module: [`fingerprint.mjs`](fingerprint.mjs). Callers import it. They do not reimplement hash or normalize.

| Export | Key | Callers |
|---|---|---|
| `signalFingerprint(fields)` | sha256 of `source` + `source_id` + space-normalized `title` | intake queue; ai-health failing signals |
| `contentFingerprint(text, kind)` | stopword tokens; readable when ≤96 else sha256 prefix of length 24; empty → `kind` | learn retro clusters |
| `hashParts(parts)` | sha256 of parts joined by newline | intake `sourceId`; learn opportunity id |
| `normalizeText(text, mode)` | mode table below | title and task dedupe keys |

## Normalize modes

| Mode | Constant | Rule | Callers |
|---|---|---|---|
| space | `SPACE` | lower, trim, collapse spaces; keep punctuation | signal titles |
| alnum | `ALNUM` | lower; non `[a-z0-9]` → space; collapse | morning-brief titles; `shared/repo-issues` issue titles after type-prefix strip |
| words | `WORDS` | lower; keep Unicode letters, digits, `_`; other → space; collapse | process-recording tasks |

Modes differ on purpose. Queues and tracked retro fingerprints stay stable when these outputs stay equal.
