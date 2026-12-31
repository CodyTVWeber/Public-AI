export function applyDefaults(raw) {
  const base = defaultConfig();
  const merged = mergeDeep(base, raw && typeof raw === "object" ? raw : {});
  return fillNamedReport(fillBypass(merged));
}

export function defaultConfig() {
  return {
    schema_version: SCHEMA_VERSION,
    branches: defaultBranches(),
    checks: [],
    database: defaultDatabase(),
    staging: defaultStaging(),
    production: defaultProduction(),
    gate: defaultGate(),
    pre_deploy_report: defaultReport(),
    runners: defaultRunners(),
    manual_steps: [],
    release_units: "",
    commissioning: defaultCommissioning(),
    packet: defaultPacket(),
    approver_names: [],
    approval_form: "",
    per_deploy: true,
    bypass: "off",
    deliver_to: "release/out",
    contents: defaultContents(),
    execute: defaultExecute(),
    rollback: defaultRollback(),
  };
}

function defaultBranches() {
  return { integration: "main", staging: "staging" };
}

function defaultDatabase() {
  return {
    migrations_dir: "db/migrations",
    schema_snapshot: "db/schema/snapshot.sql",
    ephemeral_image: "",
    checksums_file: "db/migrations/checksums.sha256",
  };
}

function defaultStaging() {
  return {
    deploy_command: "",
    suites: {
      structure: { run: "", dir: "", required: true },
      system: { run: "", dir: "", required: true },
      api: { run: "", dir: "", required: false },
    },
  };
}

function defaultProduction() {
  return {
    runner_label: "",
    deploy_command: "",
    auto_deploy: "off",
    backup_command: "",
    migrate_command: "",
    monitor_command: "",
  };
}

function defaultGate() {
  return {
    flag_file: "release/pipeline.conf",
    flag_key: "GATE_BYPASS",
    require_staging_evidence: true,
    approvals_dir: "release/approvals",
    approver_roles: ["owner"],
    denied_approver_patterns: ["bot", "automation"],
    covered_paths: ["^release/(approvals|records|gates)/"],
    evidence_format: "key-value",
    required_fields: defaultApprovalFields(),
    records_dir: "release/records",
    log_file: "release/gates/gate.log",
    require_approval_for_bypass: false,
  };
}

function defaultReport() {
  return {
    command: "",
    required: false,
    idle_condition: "active_sessions == 0",
    reports_dir: "release/reports",
  };
}

function defaultRunners() {
  return {
    workflow_dir: ".github/workflows",
    production_only_labels: [],
    list_command: "",
  };
}

function defaultCommissioning() {
  return {
    matrix_file: "",
    row_column: ROW_COLUMN,
    status_column: STATUS_COLUMN,
    required_status: "",
    done_status: "",
    records: [],
  };
}

function defaultPacket() {
  return { output_dir: "release/out", templates_dir: "release/templates" };
}

function defaultApprovalFields() {
  return [
    "release_unit",
    "environment",
    "approved_by",
    "approver_role",
    "approved_at",
    "window_start",
    "window_end",
    "approved_commit",
    "approval_doc",
    "approval_doc_sha256",
  ];
}

function defaultContents() {
  return [
    "instructions",
    "configuration",
    "evidence",
    "migrations",
    "rollback",
    "checklist",
    "approval",
    "staging-evidence",
    "pre-deploy-report",
  ];
}

function defaultExecute() {
  return {
    operator_var: "RELEASE_OPERATOR",
    controlled_host_var: "RELEASE_CONTROLLED_HOST",
    target_var: "RELEASE_TARGET",
    backup_var: "RELEASE_BACKUP",
  };
}

function defaultRollback() {
  return { scratch_var: "RELEASE_SCRATCH_DB", previous_release_var: "RELEASE_PREVIOUS" };
}

function mergeDeep(base, overlay) {
  if (Array.isArray(base)) return Array.isArray(overlay) ? overlay : base;
  if (!isPlain(base) || !isPlain(overlay)) return overlay === undefined ? base : overlay;
  const out = { ...base };
  for (const key of Object.keys(overlay)) out[key] = mergeDeep(base[key], overlay[key]);
  return out;
}

function isPlain(value) {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

function fillNamedReport(config) {
  if (!config.pre_deploy_report.command) return config;
  return {
    ...config,
    pre_deploy_report: { ...config.pre_deploy_report, required: true },
  };
}

function fillBypass(config) {
  if (typeof config.bypass === "string") return config;
  const flagFile = config.bypass.flag_file || config.gate.flag_file;
  const flagKey = config.bypass.flag_key || config.gate.flag_key;
  return {
    ...config,
    bypass: "off",
    gate: { ...config.gate, flag_file: flagFile, flag_key: flagKey },
  };
}

const SCHEMA_VERSION = 1;
const ROW_COLUMN = 2;
const STATUS_COLUMN = 6;
