---
name: email-style
description: Draft outbound email in a plain, scannable, human business voice - nested outline, delta-only, light source tags, document-shaped asks. Use when drafting or rewriting an email, when the user says /email-style, "sound like me", or "not AI-sounding".
argument-hint: "[topic or thread]"
---

# Email style

Ready-to-send markdown, human business voice. Default: nested outline, 1-4 layers.

## When

- Any outbound email: vendor, client, partner, external
- Triggers: "my voice", "not AI-sounding", "scannable"
- Not for internal logs, plans, debriefs → [outline-output](../outline-output/)

## Shape

| Layer | Form |
|---|---|
| 1 | `1. <u>**Label:**</u>` numbered topics |
| 2-4 | Indented bullets; layer 4 rare |

Word growth: [outline-hierarchy](../../shared/outline-hierarchy.md).

- Top labels and parent lines are short labels. Detail lives on leaves. Leaves: one short line.
- Parent never restates its children. Child drops words its parent already set.
- Topic labels: bold and underline through the colon (`<u>**Label:**</u>`) where the client supports rich text.
- "More outline" = deeper nesting where hierarchy helps. Not more bullets or words.
- One idea per line. Distinctions → sub-bullets, never dense paragraph.
- Open topics only: skip settled items nobody debates (delta only).
- Simple email (1–2 asks): no purpose sentence; one line per ask, phrased as the question.

## Skeleton

```markdown
**To:** Recipient
**Cc:** Observer
**Subject:** Topic: brief tail

Hi Recipient,

1. <u>**Topic:**</u>
   - <u>**Parent:**</u>
     - Child detail
       - Grandchild only when it clarifies a fork
   - <u>**Sibling:**</u> point

2. <u>**Next:**</u>
   - Point

Also for the record (already agreed, needs to be written down):
- <u>**Item:**</u> short confirmation

Close line. Offer a call if useful.

God bless,
Sender Name
```

- `Cc` omitted when empty.
- Greeting, signature, phone from user config ([Config](#config)). Closing: [Sign-off](#sign-off). Nothing personal in this repo except the default `God bless,`.

## Voice

| Do | Avoid |
|---|---|
| Warm but business; talk like a person | Legal memo, cold AI, gushing |
| Greeting + name, then the asks | Small talk by default |
| Contractions, plain words | Corporate and legal filler ([style-guide](references/style-guide.md)) |
| Tag sources lightly ([style-guide](references/style-guide.md)) | Re-teaching facts the reader knows |
| Assume recipient shares sender's time zone; omit labels | Time-zone labels on times |
| Sign-off ladder; offer a call | Stock closes and stacked softeners ([style-guide](references/style-guide.md)) |

## Sign-off

| When | Line |
|---|---|
| Default | `God bless,` |
| Thanking for a favor, or praising work done well | `Thank you,` / `Thank you very much,` |
| Apology, or a serious or sad matter | `Sincerely,` |

## Content Rules

1. **Subject:** `Topic: brief tail` (e.g. `Project Alpha: Two quick questions`). Few words; specific enough that the recipient knows the content.
2. **Opening:** 1–2 asks: none after greeting. 3+: ≤2 short sentences before `1.`
3. **Sources:** tag a claim once when from email, document, text, or in person. Never invent sources.
4. **Delta:** list only open items. "Also for the record" block = agreed items that must appear in the document.
5. **Document-shaped asks:** "please write in the order form: ..." over open-ended questions when signing or closing.
6. **Layers:** separate easily confused layers (license vs support, included vs excluded) as short sub-bullets.
7. **Banned phrases:** [references/style-guide.md](references/style-guide.md). `scripts/draft-lint.mjs` enforces.
8. **Never send** without explicit go-ahead. Drafts are files, not sent mail.

## Workflow

1. Read prior thread or notes.
2. List open items (scratch table; keep out of email).
3. Draft in skeleton.
4. Save durable drafts at `scripts/draft-path.sh TOPIC` (`draft-<topic>.md`).
5. `scripts/draft-lint.mjs FILE`. Exit 1 lists `{line, rule}`. Fix each; rerun until 0.
6. Show path. Wait for send go-ahead.

## Config

JSON. Read only from `--config PATH` → `$AI_SKILLS_EMAIL_CONFIG` → `~/.config/ai-skills/email-style.json`.

| Key | Meaning |
|---|---|
| `greeting` | Required greeting word, e.g. `Hi`; checked at start of first body line |
| `closings` | Lint allowlist for the [sign-off](#sign-off) ladder, e.g. `["God bless,", "Thank you,", "Thank you very much,", "Sincerely,"]` |
| `signature` | Name line expected after closing |
| `phone` | Number expected after closing (digits compared) |

- Missing config: signature, phone, closing, greeting checks skipped with stderr warning.
- `--skip RULE[,RULE]` drops rules by prefix. `--recipient-elsewhere` allows time-zone labels.

## Self-Check

- [ ] Subject is Topic: brief tail; parents shorter than children; topic labels bold+underlined; leaves brief?
- [ ] Sender would say this out loud to recipient?
- [ ] Scannable in 30 seconds?
- [ ] Sources tagged without re-teaching?
- [ ] Clear "what goes in the document" asks?
- [ ] Lint exits 0?
