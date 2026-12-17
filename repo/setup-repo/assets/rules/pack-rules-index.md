# Pack rules index

Rules that apply to every change and load on demand. The always-on core lives in `AGENTS.md`.

- Doc format: AI-only plan docs may be Markdown; human-facing docs keep the repo's existing format ([doc-format](doc-format.md))
- Zero dangling references and zero dead code: [dead-code](dead-code.md)
- A replacement deletes the replaced path; git history is the rollback: [delete-replaced](delete-replaced.md)
- Train the AI like an intern when the user trains, names a step, or gives a workflow recording: [intern-train](intern-train.md)
- Queryable facts (PR/MR ids, counts, status, versions) stay at their source; markdown claims live in one file, others link: [source-of-truth](source-of-truth.md)
- Edit, reduce, add — in that order: [edit-reduce-add](edit-reduce-add.md)
- Scripts, CI, hooks = skeleton; AI = muscles (glue and judgment). Process changes are merged scripts; routines call them; no hand edits on devices: [muscles-and-skeleton](muscles-and-skeleton.md)
- Context cap 200000 tokens (200k), checkpoint at ~150k; autocompact at the cap unless a user message, skill, or repo rule names another: [context-window](context-window.md)
- Conversation with humans (chat, voice, email, tickets, comments; not PR-only): [conversation](conversation.md)
- Frustration or vague "work harder": the agent's setup is the likely fault. Suggest rules, skills, hooks, model, effort, strategy, guidance, or `setup-repo`. Then cleanup rounds: extract shared copies, group by domain. Vague "better UI" also needs a reference screen and the terms for it: [frustration-fix-agent](frustration-fix-agent.md)
- Mid-conversation correction, disagreement, frustration, or rework: run [`harvest.mjs`](../repo/learn/scripts/harvest.mjs) on the transcript or the last user turn. Any hit → load [`learn`](../repo/learn/SKILL.md) with those opportunity records. Scheduled lookback: [`lookback.mjs`](../repo/learn/scripts/lookback.mjs) (`--cadence daily|weekly`); findings title `Retro findings: <window>`; prompts [`cursor-automation.md`](../repo/learn/references/cursor-automation.md), [`grok-bot-routine.md`](../repo/learn/references/grok-bot-routine.md). Pipeline: [`pipeline.md`](../repo/learn/references/pipeline.md)
- Chase an issue to the root cause. Fix what this agent can. Exact human steps for the rest: [chase-root-cause](chase-root-cause.md)
- Incoming criteria list (contract, RFP, client asks, acceptance criteria): scan every source type, map each item, review each with `file:line`; large list raises PIR rounds: [criteria-list](criteria-list.md)
- Business-capability tree: top folders are spoken domains; nested folders inherit that context. Every change: scan code and docs for the same information, code, or logic. Business detail that needs one source → extract at 2nd occurrence; code, logic, other → 3rd+ (skip reuse that may never happen). Share by domain meaning. No depth cap; a crowded folder → group deeper. Growing `shared/` is a smell; extract a generic kit (design system or other) once it has a shape. Agents lift, never sink: [business-capability-structure](business-capability-structure.md)
- Slow script, test, startup, pipeline, build, deploy, query, hook, or call: [speed-up](../engineering/speed-up/SKILL.md)
- Tests: suite shape, branch coverage, boundary values, speed: [tests](tests.md). Group by the thing under test; short case names: [test-names](test-names.md)
- Bug tasks: reproduce, record the writeup and Evidence, read that before a fix, re-run at verify: [bug-repro](bug-repro.md)
- Scripts are Bash or JavaScript: [scripting-languages](scripting-languages.md)
- File name `<skill>_<specifics>.<ext>` (full skill name): [file-naming](file-naming.md)
- Valid and sufficient data → act; verification scales with risk (id `data-sufficiency` v1): [data-sufficiency](data-sufficiency.md)
<<<<<<< HEAD
- Resources default private / secure settings on; public or anonymous access needs a documented opt-in (named caller, why default auth/privacy cannot apply, compensating control): [secure-by-default](secure-by-default.md)
=======
- Prove a UI feature on a hidden page or developer menu, then move it: [dark-page](dark-page.md). Prove an endpoint by direct call, then move it: [dark-endpoint](dark-endpoint.md)
- Branch slicing (`standard`, `documentation`, `risk-based`) and `risk_tolerance`: [small-mrs](small-mrs.md#slicing-config). Output fields: [density](density.md#handoff-and-report). Cloud model speed: [pick-model](pick-model.md#cloud-agents). Unattended merge predicate: [merge-policy](../repo/ai-risk/rules/merge-policy.md#change-risk-gate)
>>>>>>> origin/main
