---
name: inbox-triage
description: >
  Triage flagged or actionable email: check every reachable source to decide
  whether each task is done, stale, open, or needs a decision; prep drafts and
  checklists; build a local todo page. Use for "work my flagged emails", inbox
  cleanup, or "what do I still owe".
---

# Inbox triage

Read-only on sources. Never send mail, never write flags. Drafts only.

## 1. Enumerate

- Connector may lack a flag filter: scan by date window, read each candidate
- Trust only the message flag-status field (flagged / complete / not flagged). Text search for "flagged" gives false hits
- Tracker "flag added" notification emails are not mail flags
- Exclude completed flags
- Serialize calls to a rate-limited API; honor Retry-After. Parallel agents share one quota
- Record per window: enumerated / read / not paged. Show it in the coverage panel. Partial is normal for big mailboxes

## 2. Extract

Per email: ask of the user · deadline · links · sender · thread.

## 3. Status check (core)

Per email, search every reachable source:

| Source | Look for |
|---|---|
| Thread + sent mail | The user's reply |
| Chat (Teams/Slack) | Messages, channels |
| Code forge (work org vs personal; pick per org) | MRs/PRs, merged changes, code on the latest default branch (`git fetch`, read `origin/<default>`; never a stale checkout) |
| Issue tracker, wiki/docs | Status, page edits |
| Calendar | Meetings that closed it |
| HR/training portals | Completion records |

| Verdict | Meaning |
|---|---|
| done | Evidence found |
| stale | Deadline passed, cycle closed, FYI/cc only |
| open | Still the user's |
| decision | Needs the user's call |

- Cite evidence per verdict
- "Not found" ≠ proven. Label `Not verified:`

## 4. Prep open items

- Reply drafts in the mail client only; never send
- Placeholder `[ME: ...]` for facts only the user knows
- Research summaries; checklists with direct links
- Create drafts from the main session; delegated agent writes may be blocked

## 5. Page

- Template: `assets/page/` (`index.html`, `style.css`, `app.js`, `data.example.js`, `SCHEMA.md`)
- Lanes: Overdue · Reply or decide · Checklists · Quick unflags
- Has: suggested order, per-card steps with links, open-original link, copy buttons for skeleton replies, localStorage progress, hide-completed, dark mode, print, coverage panel
- Present-tense facts and `Not verified:` labels only; no corrections or history
- Build: `scripts/build-page.sh OUT_DIR DATA_JS` (copies, then `node --check`)

## 6. Verify

- JS syntax check passes
- Every URL traces to a source
- Headless browser screenshots: full page, dark mode, print

## 7. Hand-off

Tell the user to unflag or send manually when the connector cannot (drafts with inline attachments, no flag-write scope).

## 8. Factory signal

Keep the page local. When an open item asks for a codebase or AI-setup change (example: "this skill should do X"), run `development/intake/scripts/emit-change-request.mjs` with a generic title and facts only. `no` / no emit → stay here. `needs_ai` → decide, then re-run with `--ai` and `--why-no-script`. Never put private content on the queue. Contract: [Personal sources](../../development/intake/references/sub-intake.md#personal-sources).

## Delegation

One `fast` read agent per source or date window ([pick-model](../../shared/pick-model.md)). Lead synthesizes, writes drafts, builds the page.
