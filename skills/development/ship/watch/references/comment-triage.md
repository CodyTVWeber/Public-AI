# Comment triage

Used by [watch](../watch.md) on `triage_comments`. `fix-comments`: `simple` (default) fixes simple only · `yes` also attempts hard · `no` reports all. The script tag is a floor: its `hard` stays hard, its `simple` may still be hard by judgment. Unsure → hard.

| Class | Is | Do |
|---|---|---|
| Simple | One location or mechanical across few; no behavior, contract, or design call; ask unambiguous: typo, naming, nit, lint/style, dead code, a null check the reviewer spelled out, a test for a named case, doc wording, placement (private helper beside its caller, helpers below public, extract a chain) | Fix flow |
| Hard | Changes behavior, API, or data; design; scope beyond the MR; question with no stated fix (a question that states the rule or move, like "clean code says helpers go below", is simple) or ambiguous; competing asks; security; convention-wide naming asks; a generated file; touches another MR in a stack; a simple fix that fails tests twice | Tell user: author · `file:line` · ask · why hard · suggested reply or fix. Thread stays open, no reply unless asked |

Generated file (OpenAPI/Orval output, codegen dir): its comments come from the source. Recommend "no change; fix belongs at the source", and fix the source only when it is in this repo. Never hand-edit generated output.

Thread `followup: true` means the ask also names Public AI or a skill/rule change: fix the code now, then report the follow-up to the user; it never makes a thread hard.

Fix flow: same implementer (orchestrator for one-liners; batch simple comments into one round) → `regression-gate.sh` failed-first or narrowed tests for touched files → commit `fix: <ask> (review)` → push feature branch, never force → reply on the thread: attribution prefix, commit sha, one line. Counts toward the 2 fix rounds.
