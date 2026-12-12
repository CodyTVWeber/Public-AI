# Email style guide

Structure, layers, subject, sign-off, and what "more outline" means: [email-style](../email-style.md).

## Source Tags

| Source | Phrase |
|---|---|
| Their email | "your Monday email" |
| Own email | "my earlier email" |
| Document or quote | "the pricing sheet", "the renewal quote" |
| In person | "on the call you also mentioned" |
| Text message | "your text" |

One tag per claim. Never stack citations on every line.

## Banned Phrases

| Phrase | Why |
|---|---|
| "hope you're well", "hope this finds you" | Filler opener |
| "thanks so much" | Gushing |
| "please don't hesitate" | Stock close |
| "as outlined above" | Points back instead of saying it |
| "as discussed in our correspondence" | Rehash cue |
| "pursuant", "aforementioned" | Legal memo |
| "leverage", "ensure alignment" | Corporate filler |
| "I went back and reviewed" | Narrates effort. Label and nest instead. |

Also rejected: emoji, time-zone labels, walls of flat bullets, wiki-style lectures with no ask, numbered lists of pure facts with no ask.

## Distinctions as Sub-Bullets

```markdown
1. <u>**Coverage:**</u>
   - <u>**Included:**</u> detail
   - <u>**Excluded:**</u> detail
   - <u>**Mix-up:**</u> detail

   Please put both in the order form as separate lines:
   - (a) item
   - (b) item
```

## Example

```markdown
**To:** Vendor A
**Subject:** Renewal: Two remaining items

Hi Vendor A,

1. <u>**Seat count:**</u> Renew at the quoted count?
2. <u>**Support tier:**</u> Keep the pricing-sheet coverage, no add-on?

God bless,
Sender Name
```
