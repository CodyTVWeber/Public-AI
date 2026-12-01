import { test } from "node:test";
import assert from "node:assert/strict";
import { inviteText } from "../invite-text.mjs";

const PAGE = `<h1>Sample sync</h1>
<p class="meta"><b>Mon Jan 1, 2001</b> &middot; 10:00&ndash;11:00 CT &middot; Attendees: A, B</p>
<p class="goal"><b>Goal:</b> Agree the plan, and learn what we missed.</p>
<section id="agenda"><table><tbody>
<tr><td class="t">10:00&ndash;10:05</td><td><a href="#context">1. Context</a></td><td>Shared picture</td></tr>
<tr><td class="t">10:05&ndash;10:25</td><td><a href="#today">2. How it works today</a></td><td>Correct the diagram</td></tr>
<tr><td class="t">10:25&ndash;10:45</td><td><a href="#questions">3. Open questions 1&ndash;2</a></td><td>Answer each</td></tr>
<tr><td class="t">10:45&ndash;11:00</td><td><a href="#discussion">4. Open discussion</a></td><td>Open floor</td></tr>
</tbody></table></section>
<article class="card" id="q1"><span class="num">1</span><h3>Does <code>x</code> hold ids?</h3><span class="chip">Open</span><p class="why"><b>Why:</b> w</p></article>
<article class="card" id="q2"><span class="num">2</span><h3>Who watches?</h3><span class="chip done">Answered</span><p class="why"><b>Why:</b> w</p></article>`;

const lines = text => text.split("\n");

test("prints title, when, goal, timed rows, and open questions only", () => {
  const { text, problems } = inviteText(PAGE, "");
  assert.deepEqual(problems, []);
  assert.deepEqual(lines(text), [
    "Sample sync",
    "Mon Jan 1, 2001, 10:00-11:00 CT",
    "",
    "Goal: Agree the plan, and learn what we missed.",
    "",
    "10:00  Context (5 min): Shared picture",
    "10:05  How it works today (20 min): Correct the diagram",
    "10:25  Open questions 1-2 (20 min): Answer each",
    "10:45  Open discussion (15 min): Open floor",
    "",
    "Questions:",
    "1. Does x hold ids?",
  ]);
});

test("pre-read link goes last", () => {
  const { text } = inviteText(PAGE, "https://example.test/a");
  assert.equal(lines(text).at(-1), "Pre-read: https://example.test/a");
});

test("timeboxes that miss the meeting length are a problem", () => {
  const { problems } = inviteText(PAGE.replace("10:45&ndash;11:00", "10:45&ndash;10:58"), "");
  assert.match(problems[0], /sum to 58 min, meeting is 60 min/);
});

test("leftover placeholder is a problem", () => {
  const { problems } = inviteText(PAGE.replace("Shared picture", "[Shared picture]"), "");
  assert.deepEqual(problems, ["page still has [placeholders]"]);
});

test("output has no markdown or html", () => {
  const { text } = inviteText(PAGE, "");
  assert.doesNotMatch(text, /[*#`<>]|\]\(/);
});
