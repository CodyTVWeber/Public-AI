# Backend checks

Deployed backend proof uses logs plus a trace id the service already emits. The id ties one request log to one session.

Do not invent a header or correlation field the service does not already write. Local proof uses PR Proof with `curl` and `log` evidence kinds.

No sub-skill: the parent playbook loads `define.sh --type backend` and records `cross_layer`.