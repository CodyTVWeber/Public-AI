# Comment triage

Used by [watch](../watch.md) on `triage_comments`. `fix-comments`: `simple` (default) fixes simple only · `yes` also attempts hard · `no` reports all. The script tag is a floor: its `hard` stays hard, its `simple` may still be hard by judgment. Unsure → hard.

| Class | Is | Do |
|---|---|---|
| Simple | One location or mechanical across few; no behavior, contract, or design call; ask unambiguous: typo, naming, nit, lint/style, dead code, a null check the reviewer spelled out, a test for a named case, doc wording, placement (private helper beside its caller, helpers below public, extract a chain) | Fix flow |
| Hard | Changes behavior, API, or data; design; scope beyond the MR; question with no stated fix (a question that states the rule or move, like "clean code says helpers go below", is simple) or ambiguous; competing asks; security; convention-wide naming asks; a generated file; touches another MR in a stack; a simple fix that fails tests twice | Ask the user on the thread ([Hard flow](#hard-flow)). Thread stays open |

Generated file (OpenAPI/Orval output, codegen dir): its comments come from the source. Recommend "no change; fix belongs at the source", and fix the source only when it is in this repo. Never hand-edit generated output.

Thread `followup: true` means the ask also names Public AI or a skill/rule change: fix the code now, then report the follow-up to the user; it never makes a thread hard.

Fix flow: same implementer (orchestrator for one-liners; batch simple comments into one round) → `regression-gate.sh` failed-first or narrowed tests for touched files → commit `fix: <ask> (review)` → push feature branch, never force → reply on the thread: attribution prefix, commit sha, one line → resolve it (`mr-watch.sh resolve <n> <thread-id> <sha>`; allowed by the standing exception in [external-system-writes](../../../../shared/conversation/external-system-writes.md)). Order: push → reply → resolve. Counts toward the 2 fix rounds.

Resolve only simple-fixed threads, only after the push and the reply landed. Never resolve: hard threads, "no change" or decision replies, questions awaiting the human, a thread whose push failed. The pipeline of the fix sha fails (`resolved_fix_failed`) → `mr-watch.sh reopen <n> <thread-id>`, reply with the failure, fix. A human reopens a thread (`thread_reopened`) → it is `triage_comments` again; never re-resolve without a new fix.

## Hard flow

- Reply on the thread, not only in chat. Allowed without asking by the standing exception in [external-system-writes](../../../../shared/conversation/external-system-writes.md)
- Reply = attribution prefix (`🤖 _Posted by <AI assistant> (AI) on behalf of @<user>_`) · author · `file:line` · why hard · 2-3 options, one marked recommended, each checked feasible ([options-weighing](../../../../shared/options-weighing.md#rules)) · ask for a pick on the thread
- No thread (general note, ambiguity, decision): same reply as a new note on that PR/MR
- Chat gets one line linking the threads. Under `fix-comments=no` every thread takes this flow
- Keep watching: a human note after ours is `triage_comments` again ([watch-changes](watch-changes.md)). Act on the answer by the fix flow; never resolve the thread
