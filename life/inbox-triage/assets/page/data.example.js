const CARD_A = "card-a";
const CARD_B = "card-b";
const CARD_C = "card-c";
const CARD_D = "card-d";
const UNFLAG_THE_MESSAGE = "Unflag the message";
window.TRIAGE_DATA = {
  storageKey: "inbox-triage-example",
  title: "Inbox triage",
  date: "2030-01-15",
  subtitle: "3 open of 4 flagged messages",
  reminder: "Drafts are saved in the mail client and never sent. Send and unflag manually.",
  suggestedOrder: [
    { text: "Reply to the budget question (due soon)", target: CARD_A },
    { text: "Finish the training checklist", target: CARD_B },
    { text: "Unflag finished items", target: "bulk" }
  ],
  lanes: [
    { id: "overdue", title: "Overdue", cardIds: [] },
    { id: "reply", title: "Reply or decide", cardIds: [CARD_A] },
    { id: "checklists", title: "Checklists", cardIds: [CARD_B] },
    { id: "unflags", title: "Quick unflags", cardIds: [CARD_C, CARD_D] }
  ],
  bulk: {
    id: "bulk", title: "Quick unflags",
    text: "Verified done or stale. Unflag in the mail client.",
    label: "I unflagged these", cardIds: [CARD_C, CARD_D]
  },
  cards: [
    {
      id: CARD_A, title: "Question about next quarter's budget", sender: "Alex Example",
      received: "2030-01-10", due: "2030-01-17", estimate: "10 min",
      webLink: "https://mail.example.com/item/a",
      status: { key: "reply", label: "Reply" }, tags: ["decision"],
      verdict: "open",
      evidence: ["Sent mail: no reply found in thread", "Not verified: chat history older than 30 days"],
      what: "Asks which of two options to fund.",
      done: "Draft reply saved in the mail client.",
      left: "Pick an option; fill the [ME: ...] placeholder.",
      groups: [{ title: "Steps", steps: [
        { id: "a1", text: "Open the draft and choose an option", links: [{ label: "Open draft", url: "https://mail.example.com/draft/a" }] },
        { id: "a2", text: "Send the reply" },
        { id: "a3", text: UNFLAG_THE_MESSAGE, unflag: true, links: [{ label: "Open original", ref: "webLink" }] }
      ] }],
      sections: [{ id: "a-draft", title: "Reply skeleton", blocks: [{ items: [{ copy: "Hi Alex,\n\nI prefer option [ME: A or B] because [ME: reason].\n\nThanks" }] }] }]
    },
    {
      id: CARD_B, title: "Annual training due", sender: "Training Portal",
      received: "2030-01-05", due: "2030-01-31", estimate: "30 min",
      webLink: "https://mail.example.com/item/b",
      status: { key: "checklist", label: "Checklist" },
      verdict: "open", evidence: ["Portal: 2 of 3 modules complete"],
      what: "Complete three short modules.", done: "Links gathered.", left: "Finish the last module.",
      groups: [{ steps: [
        { id: "b1", text: "Complete module 3", links: [{ label: "Portal", url: "https://training.example.com/m3" }] },
        { id: "b2", text: UNFLAG_THE_MESSAGE, unflag: true }
      ] }]
    },
    {
      id: CARD_C, title: "Please review the draft doc", sender: "Sam Example",
      received: "2029-12-01", due: "2029-12-15", estimate: "1 min",
      webLink: "https://mail.example.com/item/c",
      status: { key: "stale", label: "Stale" },
      verdict: "stale", evidence: ["Deadline passed 2029-12-15", "Wiki page shows the doc published 2029-12-14"],
      what: "Review request.", done: "Doc is published.", left: "Unflag.",
      groups: [{ steps: [{ id: "c1", text: UNFLAG_THE_MESSAGE, unflag: true, links: [{ label: "Open original", ref: "webLink" }] }] }]
    },
    {
      id: CARD_D, title: "Fix merged: login redirect", sender: "Code Forge Bot",
      received: "2030-01-02", estimate: "1 min",
      webLink: "https://mail.example.com/item/d",
      status: { key: "fyi", label: "Done" },
      verdict: "done", evidence: ["Change merged to the default branch on 2030-01-03"],
      what: "Notification to follow up.", done: "Merge confirmed on the latest default branch.", left: "Unflag.",
      groups: [{ steps: [{ id: "d1", text: UNFLAG_THE_MESSAGE, unflag: true }] }]
    }
  ],
  coverage: {
    title: "Coverage", asOf: "2030-01-15",
    facts: ["Flag status read per message; text search not trusted.", "Partial coverage is normal for large mailboxes."],
    windows: [
      { label: "2030-01-01 to 2030-01-15", status: "read", note: "42 enumerated, 42 read" },
      { label: "2029-12-01 to 2029-12-31", status: "partial", note: "120 enumerated, 80 read, 40 not paged" }
    ]
  }
};
