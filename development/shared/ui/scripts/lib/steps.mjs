import { readFileSync } from "node:fs";

const ACTIONS = ["click", "expect", "fill"];

export function readSteps(file) {
  try {
    const steps = JSON.parse(readFileSync(file, "utf8"));
    const bad = Array.isArray(steps) ? steps.find((step) => !ACTIONS.some((action) => typeof step[action] === "string")) : true;
    return bad ? { error: "steps must be a JSON array of {click|expect|fill: selector[, value]}" } : { steps };
  } catch (err) {
    return { error: "cannot read steps " + file + ": " + err.message.split("\n")[0] };
  }
}

export async function runSteps(page, steps, timeout) {
  const failures = [];
  for (const step of steps) {
    const action = ACTIONS.find((name) => typeof step[name] === "string");
    try {
      await perform(page, { action, step, timeout });
    } catch (err) {
      failures.push({ step: action + " " + step[action], error: err.message.split("\n")[0] });
      break;
    }
  }
  return failures;
}

async function perform(page, { action, step, timeout }) {
  const locator = page.locator(step[action]).first();
  if (action === "click") await locator.click({ timeout });
  if (action === "fill") await locator.fill(String(step.value ?? ""), { timeout });
  if (action === "expect") await locator.waitFor({ state: step.state || "visible", timeout });
}
