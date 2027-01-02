---
name: feedback
description: Run the peer-feedback workflow - find the review request, grill the user, capture raw and grilling files, draft a clean growth-framed review, and create an anonymous reply draft. Use when the user says /feedback, "write feedback for <person>", or a review form is due.
argument-hint: "[person]"
---

# Feedback

Turn a review request into a sharp, shareable review plus an anonymous email draft. Never send. Never push.

## Steps

1. **Find the request**
   - Delegate a read-only mail search to a small-model agent: requester email → exact form questions, due date, window wording ("past six months" vs "year")
   - Headings match questions exactly; combined questions stay combined
   - Cycle (6-month vs annual) differs from the file type the user expects → flag it
2. **Read context**: the person's prior files, the repo style guide, one peer file if none exist
3. **Grill** (a `grill-me` interview skill if installed), one question at a time
   - Voice mode: listen again after cut-offs; transcripts split mid-sentence
   - Ask for one named example per claim; flag vague terms
4. **Evidence (optional)**: small-model agent runs read-only git/MR counts
   - Unverified until checked; report numbers softly ("roughly", "about")
5. **Files**, never co-mingled

| File | Content |
|---|---|
| `_Raw` | Verbatim; strip only stutter fillers |
| `_Grilling` | Question, recommended answer, verbatim reply; blunt wording stays here |
| Clean review | Growth-framed ("spin positively"): same substance, pointed forward |

6. **Draft**: one long-lived mid-size worker; lead reviews
   - Worker re-reads the file before every edit; a stale copy overwrote edits once
7. **Email** → reply draft to the requester (never send)
   - No update-draft tool: each revision = a new draft; tell the user to delete old ones
   - A signature image means the user sends from the mail client
   - Final text, anonymous:
     - No "I", no reviewer names, no signature; use "we"
     - Genericize examples that identify the author (their own tickets); never name them
   - Shape: plain deeply nested outline
     - Top level: bold question
     - First sub-bullet: tight topical label, not a sentence
     - Then detail, then "E.g."
     - Each topic once across all sections
   - Length ≈ ⅓ of the repo version
8. **Commit and push** per [commit-and-ship](../../shared/commit-and-ship.md)

## Never

- Invent content the dictation and grilling lack; ask instead
- Reword a form question
- Name a promotion title as a promise
