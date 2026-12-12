export const RULES_DIR = ".ai/rules";
export const SKILLS_DIR = ".ai/skills";
export const RECORD_PATH = ".ai/guardrails.json";
export const OLD_RECORD_PATH = ".claude/ai-guardrails.json";
export const CLAUDE_RULES = ".claude/rules";
export const CLAUDE_SKILLS = ".claude/skills";
export const AGENTS_SKILLS = ".agents/skills";
export const CURSOR_SKILLS = ".cursor/skills";
export const VENDOR_SKILL_DIRS = [AGENTS_SKILLS, CLAUDE_SKILLS, CURSOR_SKILLS];
export const CLAUDE_RULES_TARGET = "../.ai/rules";
export const CLAUDE_LINK = "claude-link";

export function vendorSkillKey(dir) {
  return dir.split("/")[0].slice(1);
}

export function vendorSkillTarget(name) {
  return "../../" + SKILLS_DIR + "/" + name;
}
