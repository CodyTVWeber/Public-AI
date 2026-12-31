# Audio-craft critic

Prompt for a fresh, read-only critic: any AI. Sonic polish for apps with sound — what scripts cannot score. Skip this critic when the product has no audio.

Shared rules: [ui_critic-rules](ui_critic-rules.md).

## Brief the critic

- Give: capture notes or a short audio/video sample of earcons and phase changes, or, at review, the UI diff plus audio affordances

## Tells

| Tell | Pass when | Fail when |
|---|---|---|
| Timbre | Short natural earcons; crafted timbre, rhythm, accent | Harsh synthetic beeps as the only cue |
| Structure | Sounds are short structured gestures, not noise bursts | Long, unstructured, or looping noise |
| Phase stop | Audio hard-stops on phase transitions | Prior cue bleeds into the next phase |
| TTS restraint | No unsolicited robotic TTS | TTS speaks without ask during the task |

### Evidence (concise)

Crafted earcons vs harsh beeps: perceived workload −8.0%, frustration −15.9%, annoyance −14.3% (ECCE 2024, [10.1145/3673805.3673822](https://doi.org/10.1145/3673805.3673822)). Effective UX sounds as short structured gestures across timbre/rhythm/accentuation (ICMI 2026, [10.1145/3776574.3831115](https://doi.org/10.1145/3776574.3831115)).

## Nudges

| Tell | Nudge |
|---|---|
| Timbre | Replace beeps with a short natural earcon |
| Structure | One short gesture; clear attack and release |
| Phase stop | Hard-stop all audio on phase change |
| TTS restraint | Mute TTS unless the user asks |

## Not here

Silent products skip this critic. Motion → [ui_motion-critic](ui_motion-critic.md). Intrinsic gate → [ui_lovability-critic](ui_lovability-critic.md).
