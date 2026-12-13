# Dual-cost billing

Public industry sources. No private client and no private repository. Personal names stay out of the prose. The outcome-billing chain uses this split. Index: [outcome-billing](../README.md).

## Truck and driver

| Role | Who | Job | Cost |
| --- | --- | --- | --- |
| Truck | AI | Heavy lifting | Direct operating costs: compute and tokens, subscriptions, maintenance, review overhead |
| Driver | Human | Monitors, directs, verifies, reviews, and maintains the system | Billable human judgment time, not raw keystrokes |

The truck does not invoice itself. The driver is paid to run it, catch failures, and own the output.

## Two cost systems

1. AI infrastructure: compute and tokens, tools, subscriptions, maintenance, review overhead
2. Human judgment hours: direction, briefing, verification, QA, revisions, system maintenance

Meld both into one billing system while the work is mixed. Then separate them: a dedicated AI infrastructure and tooling line, or a fixed or value fee, apart from human direction and review hours.

An hourly-only bill fails to map this split. Human review stays when the truck is faster.

## Industry references

### Off hourly

Hourly billing penalizes AI speed. A drop from 10 hours to 6 hours cuts the bill 40% for the same deliverable ([Tristiks](https://tristiks.com/blog/billing-for-ai-assisted-work)).

The shift is toward:

- Fixed and deliverable fees
- Milestone and sprint pricing
- Deliverable retainers ([Signal Over Noise](https://www.signalovernoise.ai/p/how-to-price-your-services-when-ai), [Yieve Berlins](https://yieveberlins.com/blogs/how-to-price-ai-assisted-service-package/))
- Base plus outcome hybrids

Keep internal time tracking to protect the effective hourly rate. Tracking is not the client-facing unit.

### Human review

Price and bill human judgment, direction, and verification. Autonomous agent runtime is not a billed hour. Equivalent pre-AI hours are not a billed hour ([WhoWorked](https://www.whoworked.com/blog/how-to-invoice-ai-assisted-work), [Billable](https://www.billable.io/blog/invoicing-for-ai-assisted-contract-work)).

Under hourly terms, bill actual human hours: briefing, prompting, QA and review, revisions. Absorb the cost of fixing obvious AI mistakes ([Knacklore](https://knacklore.com/blog/how-to-price-ai-assisted-work-when-clients-think-it-should-be-cheaper/)).

Regulated precedent prohibits billing unspent hours and treats AI output as an unverified draft that requires human review:

- ABA Formal Opinion 512 (legal)
- IRS OPR Alert 2026-19 and Circular 230 §10.27 (tax)

Source: [CPA Practice Advisor](https://www.cpapracticeadvisor.com/2026/11/13/if-ai-cut-the-hours-what-are-clients-actually-paying-for/193880/).

Disclosure: state AI use before the work, and put one plain sentence on the invoice. Do not attach token or prompt dumps.

### Frameworks

Fixed-fee floor (Yieve Berlins): `(timed human hours + rework allowance) × loaded hourly cost × (1 + margin)`. Ignore model generation minutes.

Shared-savings band (Knacklore): price between the pre-AI fee and the raw human-hours bill. Agree the split before an AI-discount request.

Hybrids ([WhoWorked](https://www.whoworked.com/blog/how-to-invoice-ai-assisted-work); [Business Insider](https://www.businessinsider.com/consulting-industry-pricing-outcome-based-ai-risk-2026-6)):

- Fixed deliverable plus hourly for scope changes
- Access retainer plus project outcome fees
- Base fee plus a performance or outcome fee

Roll routine compute into overhead. Pass heavy client-specific usage through separately.

### Agencies

- McKinsey: about 25-33% of fees are outcome or performance fees ([Business Insider](https://www.businessinsider.com/ai-reshapes-how-mckinsey-makes-money-consultancy-025-11), [Future of Consulting](https://futureofconsulting.ai/industry-news/mckinsey-outcome-pricing-partner-pay/))
- BCG: 75% of the largest AI cases use a variable fee; under one third of cases overall ([BCG](https://www.bcg.com/about/expertise/ai-changing-consulting-and-pricing-models))
- Accenture in the UK is shifting toward outcome fees ([Resultsense](https://www.resultsense.com/news/2026-12-08-accenture-uk-prebble-outcome-based-pay/))
- UserEvidence survey of 547 agencies: 45% added AI tiers, 28% use value or outcome pricing, 19% adjusted rates ([survey PDF](https://userevidence.com/wp-content/uploads/2025/07/FINAL_AI_and_the_Agency_of_the_Future.pdf))
- Productive: about one third were asked for an AI discount, and nearly half expect that ask ([Productive](https://productive.io/blog/agencies-in-the-ai-era/))
- IPA: 58% of UK agencies report little or no commercial-term reform ([IPA](https://ipa.co.uk/news/the-price-isn-t-right))
- AICPA and BILL accounting survey: hourly 63%, value billing 30% (5 points above the 2022 share), 61% raised fees for technology ([BILL](https://www.bill.com/blog/ai-ambition-survey-vol-4-findings))
