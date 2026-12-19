const SESSION_MAX = 120;
const MODIFY_TOOLS = /^(write|edit|multiedit|delete|strreplace|search_replace|write_file|create_file|edit_file|apply_patch|notebookedit|editnotebook)$/i;
const READ_TOOLS = /^(read|read_file|readfile)$/i;
const SHELL_TOOLS = /^(shell|bash|run_terminal_command|terminal)$/i;
const MCP_WRITE = /(write|edit|create|delete|update|patch|move|push_files)/i;
const AGENTS_KEY = "AGENTS.md";
const SKILL_KEY = ".cursor/skills/align-to-monitor/SKILL.md";

export function classify(event, call) {
  if (call.name === "beforeshellexecution" || SHELL_TOOLS.test(call.tool)) return shellChange(event, call.input);
  if (MODIFY_TOOLS.test(call.tool) || mcpWrite(call.tool)) return { modifying: true, what: "tool " + call.tool };
  return { modifying: false, what: "" };
}

export function isReadTool(tool) {
  return READ_TOOLS.test(tool);
}

export function isShellTool(tool) {
  return SHELL_TOOLS.test(tool);
}

export function shellReads(cmd) {
  const text = String(cmd || "");
  const found = [];
  if (/(^|[\s'"\/=])AGENTS\.md\b/.test(text)) found.push(AGENTS_KEY);
  if (/align-to-monitor\/SKILL\.md\b/.test(text)) found.push(SKILL_KEY);
  return found;
}

export function pathFrom(input) {
  return input.file_path || input.path || input.target_file || input.filePath || input.file || "";
}

function shellChange(event, input) {
  const cmd = event.command ?? input.command ?? "";
  return { modifying: shellWrites(cmd), what: "shell: " + String(cmd).slice(0, SESSION_MAX) };
}

function shellWrites(cmd) {
  const text = String(cmd || "");
  if (hasRedirect(text) || /\btee\b/.test(text)) return true;
  if (/\bsed\b[^|;&]*\s-i\b|\bperl\b[^|;&]*\s-i\b/.test(text)) return true;
  if (/(^|[\s;&|(])(mv|cp|rm|touch|truncate|install|ln|dd|patch|rsync|chmod)\s/.test(text)) return true;
  if (/\bgit\s+(apply|checkout|restore|reset|rm|mv|stash|clean|am|cherry-pick|revert|merge)\b/.test(text)) return true;
  return interpreterWrites(text);
}

function hasRedirect(text) {
  const noDevNull = text.replace(/\d?>&\d/g, "").replace(/\d?>>?\s*\/dev\/null/g, "");
  return /(^|[^<])>>?\s*[^\s&]/.test(noDevNull);
}

function interpreterWrites(text) {
  return /\b(python3?|node|ruby|perl)\b/.test(text) && /(write|open\s*\([^)]*['"][wa]|appendFile|writeFile|>)/.test(text);
}

function mcpWrite(tool) {
  return /^MCP:/i.test(tool) && MCP_WRITE.test(tool);
}
