Date: 2026-12-05

## Proof

PR: https://github.com/CodyTVWeber/Public-AI/pull/46

Commands and stdout from `verify.sh` land under `out/` on the feature branch.

| Claim | AC | Kind | Where |
| --- | --- | --- | --- |
| Each ecosystem door fills `.public-ai/` and root `rules` and `skills` links | AC-1 | atdd | `out/ecosystem.txt` |
| New paths gitignored; pre-existing `rules` file unchanged | AC-2 | atdd | `out/ecosystem.txt` |
| `bootstrap.sh --plan` still describes tracked rules | AC-3 | atdd | `out/ecosystem.txt` |
| `public-ai-sync` consumer install still passes | AC-4 | atdd | `out/consumer.txt` |
| Diff adds no registry publish workflow for the new packages | AC-5 | script | `out/registry-guard.txt`, `out/verify.txt` |

## Scripts

- `verify.sh` — `ecosystem-install.test.sh`, `public-ai-sync-consumer.test.sh`, registry-publish guard on new workflow files