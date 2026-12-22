import { scrubCards } from "./scrub_luhn.mjs";
import { maskProtected } from "./scrub_protect.mjs";
import { scrubSecrets } from "./scrub_secrets.mjs";
import { scrubSpokenDigits } from "./scrub_spoken.mjs";

export function scrubText(text) {
  const { text: masked, restore } = maskProtected(text);
  const once = scrubSecrets(scrubSpokenDigits(scrubCards(masked)));
  return restore(once);
}
