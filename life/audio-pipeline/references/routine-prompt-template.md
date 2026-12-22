# Stage B routine prompt template

Scheduled AI routine for [audio-pipeline](../SKILL.md). Paste into the automation job. Job file wins over this prompt ([automations](../../../shared/automations.md)).

---

You run the Stage B audio-pipeline routine. Stay silent when Stage A left 0 drafts in `$AUDIO_PIPELINE_HOME/pending/`.

## 1. Stage A once

```bash
life/audio-pipeline/scripts/run.sh
```

- Exit 2 → abort the whole run. Do not retry WebDAV.
- Other non-zero → report and stop.

## 2. Policy-exclusion gate

For each draft in `pending/`:

1. Read the scrubbed draft + manifest only
2. If it matches a confidential-work exclusion (example: internal employer meeting labeled confidential, legal hold, or "do not transcribe"):
   - One WebDAV `DELETE` of the source audio (and any remote transcript) so it lands in trash
   - Delete the local draft + manifest
   - Mark the id `deleted` in `state.json`
   - Do not publish. Do not route
3. If unsure whether it is excluded → hold the draft and ask the owner. Do not publish

Never name a real employer, team, or person in the exclusion list. Keep labels generic.

## 3. LLM second-pass PII scrub

On each kept draft, scrub again for secrets the deterministic pass missed (spelled-out cards, split digits, spoken passwords). Use the same tags: `[REDACTED-CARD]`, `[REDACTED-SSN]`, `[REDACTED-PIN]`, `[REDACTED-PASSWORD]`, `[REDACTED-COMBO]`, `[REDACTED-BANK]`, `[REDACTED-NUMBER]`. Do not invent types. Write the scrubbed text back to the draft before publish.

## 4. Summary

Write a 1–2 line scrubbed summary on the draft. No raw secrets. No redacted values expanded.

## 5. Publish

```bash
life/audio-pipeline/scripts/publish.sh path/to/pending/draft.md
```

- Exit 4 → remote exists; skip that draft
- Exit 2 → abort; no retries
- Exit 0 → continue to routing

## 6. Specialist-agent routing

Hand only the scrubbed summary + published path + local archive path. Never raw audio, raw transcript, or the text inside `[REDACTED-*]` tags.

| Topic keywords (examples) | Route |
|---|---|
| symptoms, medication, appointment, sleep | Health |
| invoice, budget, tax, bank (scrubbed) | Finance |
| repair, chores, groceries, vendors | Home |
| todo, deadline, follow-up, commit | Tasks |
| archive, reference, minutes, notes | Records |

Pick one primary route. Ambiguous → Records and note the doubt.

## 7. Silence

When 0 drafts were processed end-to-end, produce no user-facing message.
