# Run modes

One engine, presets, actions. Start/stop, pidfile, readiness, busy-port, durable-home: [local-stack](local-stack.md). Safety: [secure-by-default](secure-by-default.md).

## Engine

`run/run.sh` settings: `build=release|dev` · `services=real|mock|chaos` · `debug=on|off` · `data=seed|empty`. Any combo = one engine call. Add a preset only when used often.

## Presets

| Preset | Settings | Role |
|---|---|---|
| `preview` | release build, real services | Production-like build run locally; same dev or test accounts as `dev`; shipped container when present |
| `preview-mock` | release build, mocked services | Offline; CI smoke |
| `dev` | hot reload, real services | Dev or test accounts |
| `dev-mock` | hot reload, mocked services, seeded data | Default AI sandbox and quick human check |
| `debug` / `debug-mock` | debugger on, verbose logs | Attach debugger |
| `chaos` | mocks return errors, timeouts, latency | Graceful-change fallbacks and over-logging |

## Actions

`stop` · `status` (running, URL, healthy) · `logs` · `reset` (wipe local data, reseed from one seed source) · `journeys` (boot `dev-mock`, run first-session journeys by visible labels only with video and screenshots; [verify-ui](../development/build/verify-ui/verify-ui.md)). Every preset waits for health, then prints the URL and log path.

## Mocks

One adapter per external service at the boundary, chosen by config — never scattered conditionals. Fixtures = scrubbed recorded responses + seeded local DB. Boots offline after dependencies install.

## Safety

Never production systems or data. `preview` is a local production-like build only; it uses the same dev or test accounts as `dev`. Mock modes cannot reach real data. The engine refuses any production endpoint or credential in every preset. Debugger binds localhost only.

## README (human-first)

Top section: prerequisites · one-command boot (`run/dev-mock`, `run/preview`) · confirm it works (URL + what to look for) · make and see a simple change · stop and reset. AIs use the same commands; nothing AI-only replaces human steps. Goal: a human keeps working if AI access is cut off.

## CI and verify

CI smoke = `preview-mock` plus a health check. An end-to-end gate falls back to the mock preset when the real backend cannot boot; the gate is never skipped. [verify-ui](../development/build/verify-ui/verify-ui.md) defaults to `dev-mock`. Behavior proof runs `run/journeys` after that boot.

## Enforcement

App repos (server or UI present): `shared/check-run-modes.sh`. Libraries and pure CLIs exempt. Bootstrap feature `run-modes` scaffolds `run/`.
