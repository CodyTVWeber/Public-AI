# Device emulator

Vendor-neutral. Say **device** and **gateway/bridge**. Never a vendor or brand name in pack docs.

## Where it fits

| Stage | Rule |
| --- | --- |
| [verify-change](../verify-change.md) | A device-integration change runs against an emulator that reproduces the device's real wire behavior, including quirks captured from production logs |
| [monitor](../../../ship/monitor/monitor.md) / [post-merge-monitor](../../../ship/post-merge-monitor/SKILL.md) | Scheduled end-to-end probe with a dedicated **test device identity** that never displaces a real device. Alert on failure |

## Build the emulator

| Piece | Rule |
| --- | --- |
| Sources | Protocol docs for the wire + production logs of the real device |
| Fidelity | Match transport/TLS, subprotocol, channel order, first-message identification, heartbeats, reconnect, close codes |
| Regression | Each device bug found in prod gets an emulator scenario that fails on the old code and passes on the fix |
| Artifacts | Save wire payloads; optional visual render of device state |

## Factory and ratchet

| Hook | Rule |
| --- | --- |
| Checklist `check` | Reserved value `synthetic`: scheduled E2E device probe via the test device identity. Idea only; runner `check` values stay `tracker` \| `vuln` \| `logs` \| `feeds` |
| Risk ratchet | A device-integration path may receive an append-only restriction under `.ai/risk/restrictions/` that raises `min_risk`. Schema may only raise risk ([factory design](../../../../docs/2026-12-31-ai-factory-hourly-runner.md#one-way-risk-ratchet)) |
