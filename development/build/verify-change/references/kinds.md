# Evidence kinds

Menu. Pick the rows that prove this solution. Skip the rest.

| Kind | Use when | On the PR | Next to the plan |
| --- | --- | --- | --- |
| `image` | how a screen looks | before and after `![alt](url)` inline ([inline-media](inline-media.md)) | link in `evidence.md` |
| `video` | click, type, motion, sequence | short `![alt](url)` video inline | link |
| `curl` | backend call | curl or http block (no `curl` needed), status, response fragment | script may issue the call; tiny stdout |
| `query` | database shape or row | read-only SQL and the result; which database | `.sql` and/or a script; tiny result |
| `log` | trace or correlation | log line | snippet |
| `diagram` | every runtime change | mermaid of the changed hop in **Diagram** | in `evidence.md` or the PR |
| `script` | edge function or anything a command can show | paste stdout; Try it clones the branch and runs it (`try-it.sh`) | the `.sh` |
| `build` | a check command still runs; logic proved by a declared gate (Vitest, `npm run verify`) | check command, stdout, CI link or local gate line | — |
| _(empty)_ | docs, comments, rename, formatting; no runtime behavior | **no behavior change** line; no screenshots or scripts | `kinds: []` and a `reason`; no `.sh` |

Empty `kinds` is a pick, not a miss. Do not invent evidence. A still image is not proof of a behavior. Kinds follow change type: UI → `image` / `video`; logic → `build` / `log`; backend → `curl` / `log`. Backend or database that a person reaches through a screen also needs that screen's video.

Fake or local data only. No production rows, secrets, or real personal data.
