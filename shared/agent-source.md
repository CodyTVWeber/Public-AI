# One source for agent rules

`AGENTS.md` is the entry point; canonical rules live in `shared/` (or the `rules/` link a consumer installs). A vendor file only redirects to `AGENTS.md`.

| File | Role |
| --- | --- |
| `AGENTS.md` | Entry. Links canonical rules; never holds a second copy |
| `CLAUDE.md` | Claude redirect |
| `GEMINI.md` | Gemini redirect |

- Redirect body: `@AGENTS.md`. Optional one line: do not edit; entry is `AGENTS.md`
- A product that already reads `AGENTS.md` (Cursor, Codex, Copilot) gets no second file
- A new product that only reads its own filename: add that filename as a redirect. Do not copy rules into it
- Never edit a redirect. A redirect that holds real rules is a mistake: move the rules to their canonical file and leave the redirect
