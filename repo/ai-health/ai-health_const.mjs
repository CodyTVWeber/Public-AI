export const EXIT_OK = 0;
export const EXIT_FAIL = 1;
export const EXIT_USAGE = 2;
export const SKILL_FILE = "SKILL.md";
export const SKILL_ROOTS = [".agents/skills", ".claude/skills", ".cursor/skills", ".grok/skills"];
export const ENTRY_FILES = ["AGENTS.md", "CATALOG.md"];
export const REDIRECT_FILES = ["CLAUDE.md", "GEMINI.md"];
export const GUARDRAILS_MARK = "ai-guardrails:begin";
export const POINTER_BODY = "@AGENTS.md";
export const MANIFEST_REL = "repo/setup-repo/assets/skills-manifest.json";
export const WIRED_REL = ".public-ai/.wired";
export const START_HERE = "start-here/SKILL.md";
export const YOUNG_DAYS = 60;
export const UNUSED_DAYS = 60;
export const SHINGLE = 5;
export const MINHASH = 32;
export const JACCARD_MIN = 0.5;
export const CODE_BLOCK_MAX = 15;
export const NEST_MAX = 4;
export const FILLER = [
  "in order to",
  "it is worth noting",
  "please note",
  "as mentioned",
  "needless to say",
  "at the end of the day",
];
export const CLI_NAMES = ["claude", "cursor", "gemini", "grok"];
export const READ_LOG_CANDIDATES = [
  ".public-ai/reads.jsonl",
  ".public-ai/session-reads.jsonl",
  "reads.jsonl",
];
export const GATE_LOG_HINTS = ["public-ai-gate", "session-reads", "reads.jsonl"];
