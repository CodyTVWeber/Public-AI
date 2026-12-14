# Agent setup

Portable global agent rules: density-first, clean-code floor, safe external writes. Rules live in `AGENTS.md`. Each product file only redirects there ([rules/agent-source.md](../../shared/agent-source.md)).

## Files

| File | Destination | Purpose |
|---|---|---|
| `AGENTS.md` | `<product-home>/AGENTS.md` | Generic rules: density, comments, docs, thinking, context, checks, frustration, external systems |
| `CLAUDE.md` | `~/.claude/CLAUDE.md` | Redirect to `AGENTS.md` |
| `GEMINI.md` | `~/.gemini/GEMINI.md` | Redirect to `AGENTS.md` |
| `statusline-command.sh` | `~/.claude/statusline-command.sh` | Claude status bar: model, context %, tokens, git branch and dirty flags |
| `../../shared/` (in this repo) | load on demand | Repo-independent rules `AGENTS.md` links to |

Products that already read `AGENTS.md` (Cursor, Codex, Copilot) get that file only.

## Vendor paths

Every skill README links here for installing. Evidence column: `verified` names the test that proves it; everything else is `claimed, not verified`.

| Agent | Entry file | Skills | Hooks | Evidence |
|---|---|---|---|---|
| Claude Code | `CLAUDE.md` redirect (`@AGENTS.md`); user level `~/.claude/CLAUDE.md` | This pack: `.claude/skills/<name>` relative symlink to the authored folder (`repo/install-self-skills.mjs`). Consumer: `.ai/skills/<name>`, linked from `.claude/skills/<name>`. User: `~/.claude/skills/<name>` | Repo: `.claude/settings.json`, or `.claude/settings.local.json` in local mode. Statusline: `~/.claude/statusline-command.sh` + `statusLine` in `~/.claude/settings.json` | Verified: this pack's links and the home-directory links (`repo/install-self-skills.test.sh`); consumer links and hook files (`repo/setup-repo/scripts/tests/bootstrap.test.sh`, `bootstrap-local.test.sh`). Claimed, not verified: that Claude Code loads each path; statusline |
| Gemini CLI | `GEMINI.md` redirect (`@AGENTS.md`); user level `~/.gemini/GEMINI.md` | none documented here | none documented here | Verified: redirect text (`bootstrap.test.sh`); home redirect link (`repo/install-self-skills.test.sh`). Claimed, not verified: that Gemini CLI reads it |
| Cursor | reads `AGENTS.md`; no second file | This pack: `.agents/skills/<name>`, `.cursor/skills/<name>`, and `.claude/skills/<name>` relative symlinks to the authored folder. User: `~/.cursor/skills/<name>` | `.claude/settings.json` (Grok Build loads Claude hooks). `.cursor/` is a Cursor-owned path | Verified: link targets, including the home directory (`repo/install-self-skills.test.sh`). Claimed, not verified: that Cursor loads each path |
| Codex | reads `AGENTS.md`; no second file | none documented here | none documented here | Claimed, not verified |
| Copilot | reads `AGENTS.md`; no second file | none documented here | none documented here | Claimed, not verified |
| Grok | `AGENTS.md` | `~/.grok/skills/<name>` (symlink the skill folder; the skill's `.md` doubles as `SKILL.md`) | none documented here | Verified: home skill links (`repo/install-self-skills.test.sh`). Claimed, not verified: that Grok loads each path |
| Other | `AGENTS.md` | `~/.agents/skills/<name>` | none | Verified: home skill links (`repo/install-self-skills.test.sh`). Claimed, not verified: that a client loads `~/.agents/skills` |

- A skill folder installs by symlink, so repo edits stay live. Skills that ship `scripts/` need the whole folder linked and `chmod +x scripts/*.sh`
- A product that only reads its own filename gets a redirect file, never a copy of the rules ([agent-source](../../shared/agent-source.md))

## Setup

```sh
npm install -g public-ai-sync
public-ai-user
```

`public-ai-user` links every skill into `~/.agents/skills`, `~/.claude/skills`, `~/.cursor/skills`, and `~/.grok/skills`. It links `AGENTS.md` and `CLAUDE.md` into `~/.claude`, and `AGENTS.md` and `GEMINI.md` into `~/.gemini`. `--check` prints the plan and writes nothing. A second run refreshes the links. Inside a checkout of this pack, the links point at that checkout. Otherwise the command clones the pack into `~/.public-ai/src` and links that tree. `PUBLIC_AI_DIR` selects a checkout. `--home DIR` selects the directory that receives the links.

A checkout can link the rule files, the statusline, and one skill without npm. `public-ai-user` links every skill and does not link the statusline.

```bash
git clone <this-repo-remote> ~/code/<this-repo>
repo=~/code/<this-repo>

link_home() {
  mkdir -p "$1"
  ln -sfn "$repo/repo/ai-setup/AGENTS.md" "$1/AGENTS.md"
  ln -sfn "$repo/repo/ai-setup/$2" "$1/$2"
}
link_home ~/.claude CLAUDE.md
link_home ~/.gemini GEMINI.md

ln -sfn "$repo/repo/ai-setup/statusline-command.sh" ~/.claude/statusline-command.sh
chmod +x "$repo/repo/ai-setup/statusline-command.sh"
ln -sfn "$repo/development/build/implement" ~/.claude/skills/implement
```

Statusline in `~/.claude/settings.json`:

```json
"statusLine": {
  "type": "command",
  "command": "bash ~/.claude/statusline-command.sh"
}
```

`AGENTS.md` links resolve to `../../shared/` inside this repo. When the file is copied or symlinked elsewhere, install rules per repo with `repo/setup-repo` or keep a `shared/` mirror next to the pack.

## Behavior

Rules and thresholds: `AGENTS.md` (pointers into `shared/`).
