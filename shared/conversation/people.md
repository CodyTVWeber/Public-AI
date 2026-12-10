# People

Every person named in a conversation, doc, or tracker item is resolved to a real directory entry before it is written down.

| Step | Rule |
|---|---|
| Resolve | Look each name up in the org directory, chat tool, and mail tool (people search). A spoken or transcribed name is a guess at spelling, not a fact |
| Write | Use the directory's display name; never the speech-to-text spelling |
| Mention | In tracker items, comments, and chat, use a real mention (tracker account lookup), not plain text |
| Unresolved | No hit or several hits → ask once. Until answered, mark `Unverified:` and write no mention |

- Applies in [align](../../development/plan/align/align.md) (restatement, Agreed, open questions, `Confirmed by:`) and [ticket](../../development/plan/ticket/ticket.md) (body, owners, reviewers)
- Never publish contact details beyond the name and mention
