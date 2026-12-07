# Agent setup

Portable global agent rules: density-first, clean-code floor, safe external writes. Rules live in `AGENTS.md`. Each product file only redirects there ([rules/agent-source.md](../../shared/agent-source.md)).

## Files

| File | Destination | Purpose |
|---|---|---|
| `AGENTS.md` | `<product-home>/AGENTS.md` | Generic rules: density, comments, docs, thinking, context, checks, frustration, external systems |
| `CLAUDE.md` | `~/.claude/CLAUDE.md` | Redirect to `AGENTS.md` |
| `GEMINI.md` | `~/.gemini/GEMINI.md` | Redirect to `AGENTS.md` |
| `statusline-command.sh` | `~/.claude/statusline-command.sh` | Claude status bar: model, context %, tokens, git branch and dirty flags |
| `../rules/` | load on demand | Repo-independent rules `AGENTS.md` links to |

Products that already read `AGENTS.md` (Cursor, Codex, Copilot) get that file only.

## Vendor paths

Every skill README links here for installing. Evidence column: `verified` names the test that proves it; everything else is `claimed, not verified`.

| Agent | Entry file | Skills | Hooks | Evidence |
|---|---|---|---|---|
| Claude Code | `CLAUDE.md` redirect (`@AGENTS.md`); user level `~/.claude/CLAUDE.md` | This pack: `.claude/skills/<name>` relative symlink to the authored folder (`repo/install-self-skills.mjs`). Consumer: `.ai/skills/<name>`, linked from `.claude/skills/<name>`. User: `~/.claude/skills/<name>` | Repo: `.claude/settings.json`, or `.claude/settings.local.json` in local mode. Statusline: `~/.claude/statusline-command.sh` + `statusLine` in `~/.claude/settings.json` | Verified: this pack's links (`repo/install-self-skills.test.sh`); consumer links and hook files (`repo/setup-repo/scripts/tests/bootstrap.test.sh`, `bootstrap-local.test.sh`). Claimed, not verified: that Claude Code loads each path; user-level paths; statusline |
| Gemini CLI | `GEMINI.md` redirect (`@AGENTS.md`); user level `~/.gemini/GEMINI.md` | none documented here | none documented here | Verified: redirect text (`bootstrap.test.sh`). Claimed, not verified: that Gemini CLI reads it; user-level path |
| Cursor | reads `AGENTS.md`; no second file | This pack: `.agents/skills/<name>`, `.cursor/skills/<name>`, and `.claude/skills/<name>` relative symlinks to the authored folder | `.claude/settings.json` (Grok Build loads Claude hooks). `.cursor/` is a Cursor-owned path | Verified: link targets (`repo/install-self-skills.test.sh`). Claimed, not verified: that Cursor loads each path |
| Codex | reads `AGENTS.md`; no second file | none documented here | none documented here | Claimed, not verified |
| Copilot | reads `AGENTS.md`; no second file | none documented here | none documented here | Claimed, not verified |
| Grok | `AGENTS.md` | `~/.grok/skills/<name>` (symlink the skill folder; the skill's `.md` doubles as `SKILL.md`) | none documented here | Claimed, not verified |
| Other | `AGENTS.md` | `~/.agents/skills/<name>` | none | Claimed, not verified |

- A skill folder installs by symlink, so repo edits stay live. Skills that ship `scripts/` need the whole folder linked and `chmod +x scripts/*.sh`
- A product that only reads its own filename gets a redirect file, never a copy of the rules ([agent-source](../../shared/agent-source.md))

## Setup

```bash
git clone <this-repo-remote> ~/code/<this-repo>
repo=~/code/<this-repo>

link_home() {
  mkdir -p "$1"
  ln -sfn "$repo/AI-setup/AGENTS.md" "$1/AGENTS.md"
  ln -sfn "$repo/AI-setup/$2" "$1/$2"
}
link_home ~/.claude CLAUDE.md
link_home ~/.gemini GEMINI.md

ln -sfn "$repo/AI-setup/statusline-command.sh" ~/.claude/statusline-command.sh
chmod +x "$repo/AI-setup/statusline-command.sh"
ln -sfn "$repo/skills/development/build/implement" ~/.claude/skills/implement
```

Statusline in `~/.claude/settings.json`:

```json
"statusLine": {
  "type": "command",
  "command": "bash ~/.claude/statusline-command.sh"
}
```

Links in `AGENTS.md` to `../rules/` resolve inside this repo. When the file is copied or symlinked elsewhere, copy `rules/` next to it or install the rules per repo with `repo/setup-repo`.

## Behavior

| Rule | Summary |
|---|---|
| Density | Bullets and tables first; bold the load-bearing phrase; no filler |
| Comments | None; extract or rename |
| Docs | Current state, or a dated immutable snapshot |
| Clean code | `code-quality-check.sh`: file size, function order, length, params, nesting, guard wraps |
| Thinking | Telegraphic reasoning, fewest tokens that still decide |
| Context window | Cap 200000 tokens (200k), checkpoint at ~150k, unless a closer instruction names another; autocompact at the cap |
| Split | Scripts, CI, hooks take compute; AI is glue and judgment. Process changes are merged scripts; routines call them; no hand edits on devices |
| Checks | Scripts decide mechanical checks; AI judges only the gaps |
| External writes | Ask first; disclose agency |
| Entry points | Edit `AGENTS.md` only; vendor files redirect there |
| Frustration | Vague harder or frustration → setup tweak, then cleanup rounds (extract copies, domain grouping, reference screen) |
| Business capability | Top folders are spoken domains; 2 consumers → lift guideline, 3 → near-hard; agents lift, never sink |
| Teaching mode | Off by default |
