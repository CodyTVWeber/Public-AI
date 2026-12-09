---
name: outline-output
description: Output form and density for all agent output (chat, drafts, PR descriptions) - nested outline, word economy, plain voice. Use when writing any reply, draft or description, or when the user says /outline-output or asks for scannable, dense output.
---

# Outline output

Applies to all agent output: chat replies, drafts, PR descriptions. Extends [email-style](../email-style/), which covers outbound email in full.

## Shape

Outline form: [email-style](../email-style/) Shape. Label length: [outline-hierarchy](../../shared/outline-hierarchy.md).

## Word economy

Opening length and delta: [email-style](../email-style/). Fewer words: [density](../../shared/density.md).

- No lead-in that restates its heading

## Voice

[email-style](../email-style/) voice, plus no coach voice and no hype. Messages sent on someone's behalf follow that skill's greeting, closing, and config.

## Rejected

Banned phrases, emoji, time-zone labels, flat bullets, and lectures with no ask: [style-guide](../email-style/references/style-guide.md). A paragraph becomes a label and nested points.

## Handoffs between agents

- **Talked:** claim a conversation only after sending message and receiving reply
- **In flight:** don't poll or re-ask
- **Acks:** none between agents; success assumed
- **Start:** give user an estimate so they can follow up
- **Fail:** always report to user, incl. approvals needed or any other blocker

## Self-check

- [ ] [email-style](../email-style/) self-check, for any draft a person will read
- [ ] Written drafts: `node writing/email-style/scripts/draft-lint.mjs FILE --profile output` exit 0. Exit 1 → fix listed lines.
