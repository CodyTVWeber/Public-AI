# Local dev loop

| Symptom | Technique | Verify |
|---|---|---|
| Edit → feedback takes minutes | Run only the tests and checks for changed files | Time from save to result |
| Full restart on each edit | Hot reload or watch mode | Restart count |
| Full suite before each commit | Fast tier locally; full tier in CI | Fast tier time; full tier still gated |
| Environment rebuilt per task | Reuse a prepared copy; copy a template, not rebuild | Setup time |
| Slow editor or agent feedback hook | [hooks](hooks.md) | Per-edit latency |
| Waiting on a service you do not change | Local stub or recorded response | Time; stub matches the contract |
