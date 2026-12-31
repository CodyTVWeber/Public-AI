# User-guidance critic

Prompt for a fresh, read-only critic: any AI. How any UI guides a person through a flow — first use, onboarding, setup, wizards, multi-step tools, dashboards, settings, forms, and learning apps — on mobile and desktop. What scripts cannot score.

Shared rules: [ui_critic-rules](ui_critic-rules.md).

## Brief the critic

- Give: PNG paths (verify capture, PR shots) of guidance, empty states, and multi-step chrome, interaction video when a cue or checklist is in scope, or, at review with no PNG, the UI diff

## Tells

| Tell | Pass when | Fail when |
|---|---|---|
| Value first | Person does a real action and sees value before signup, setup, permissions, or commitment; later asks arrive after a win, framed by what they unlock; optional asks stay skippable | Account, setup, permission, or promo wall blocks value; permission asked out of context |
| One next step | One highlighted next action per step; one decision or job per step; competing CTAs and fallbacks stay quiet; steps that share controls stay on one screen | Several equal CTAs compete; unrelated asks stack on one step; interdependent controls split across steps |
| Right-time cues | Inline contextual cue at the moment of need beside the step; dismissible and findable again; brief; covers only unfamiliar features; detail on request | Blocking tour wall, deck-of-cards carousel, or upfront modal walkthrough; cue explains obvious controls; cue cannot be recalled; steps must be memorized |
| Learn by doing | Guidance has the person perform the real action or a safe practice or test run | Guidance only shows or tells (passive slides) |
| Starter state | Empty screens say what belongs and offer a template, sample data, or the one filling action | Blank void reads as loading or broken, or leaves nothing to begin from |
| Paced disclosure | Few core options show first; advanced controls sit behind one clearly labeled control; disclosure stays at most 2 levels | All options dump at once; advanced path is hidden or unlabeled; 3+ disclosure levels stack |
| Tailored start | Setup questions appear only when the answer changes the path, say why, stay brief and skippable; checklists list only critical jobs, can start partly checked, and can be left and resumed | Questions change nothing; ask unexplained data; ask theme choice before first use; force a checklist with no way out or back |
| Device fit | Desktop: inline empty states, side checklist, non-blocking coachmark or hotspot, or hover tips (blocking modal only for a required choice). Mobile: single-column step focus, primary action in thumb reach, compact top progress, zero horizontal overflow | Desktop forces a full-screen tour where an inline cue works; mobile guidance overflows, hides the next action, or stacks prompts |

### Evidence (link, do not restate)

GoodUX: [Duolingo onboarding](https://goodux.appcues.com/blog/duolingo-user-onboarding), [Notion](https://goodux.appcues.com/blog/notions-lightweight-onboarding), [DocuSign](https://goodux.appcues.com/blog/docusign-onboarding-checklist), [Airtable](https://goodux.appcues.com/blog/airtables-context-specific-tool-tips), [PandaDoc](https://goodux.appcues.com/blog/pandadocs-quick-start-templates). NN/g: [mobile-app onboarding](https://www.nngroup.com/articles/mobile-app-onboarding/), [tutorials vs contextual help](https://www.nngroup.com/articles/onboarding-tutorials/), [progressive disclosure](https://www.nngroup.com/articles/progressive-disclosure/), [empty states](https://www.nngroup.com/articles/empty-state-interface-design/). [Growth.Design Duolingo retention](https://growth.design/case-studies/duolingo-user-retention). [Built for Mars Granola](https://builtformars.com/case-studies/granola).

## Nudges

| Tell | Nudge |
|---|---|
| Value first | Real win before signup, setup, or permissions |
| One next step | One primary CTA; one job per step |
| Right-time cues | Inline dismissible cue at need; no tour wall |
| Learn by doing | Have them do the real action or a practice run |
| Starter state | Name what belongs; offer template or fill action |
| Paced disclosure | Core options first; one labeled advanced path |
| Tailored start | Ask only path-changing, skippable questions |
| Device fit | Desktop inline cues; mobile thumb-reach primary |

## Not here

Journey bars / map-over-menu / per-lesson art → [ui_journey-progress-critic](ui_journey-progress-critic.md). Peak-end celebrations → [ui_peak-end-critic](ui_peak-end-critic.md). Intrinsic gate / mascot medium → [ui_lovability-critic](ui_lovability-critic.md). Job, action, states, access → [ui-interaction](../../ui-interaction/ui-interaction.md).
