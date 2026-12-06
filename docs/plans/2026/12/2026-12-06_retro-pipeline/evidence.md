Date: 2026-12-06

## Proof

PR: https://github.com/CodyTVWeber/Public-AI/pull/66

Commands and stdout from `verify.sh` land under `out/` on the feature branch.

| Claim | AC | Kind | Where |
| --- | --- | --- | --- |
| Harvest prints `disagreement` then `rework` | AC-1 | script | `out/harvest.txt` |
| `problems` empty on a valid record, non-empty on `{kind:"nope"}` | AC-2 | script | `out/problems.txt` |
| Three same-fingerprint rows emit `proposal.target` `public-ai-files` | AC-3 | script | `out/aggregate-three.txt` |
| Two same-fingerprint rows emit `proposal` `null` | AC-4 | script | `out/aggregate-two.txt` |
| `lookback.mjs --fixtures` has opportunities and grok-bot `confirmed` false | AC-5 | script | `out/lookback.txt` |
| `lookback.mjs --source missing` exits 2 | AC-6 | script | `out/unknown-source.txt` |

## Scripts

- `verify.sh` — harvest, opportunity `problems`, aggregate `--min 3`, lookback `--fixtures`, unknown source
