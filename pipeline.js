import fs from "node:fs";

export function processEvents(input) {
  // Initial starter implementation (deliberately broken / incomplete):
  // Issues to resolve:
  // - Lacks structural JSON deduplication
  // - Marks queue approved as success
  // - Does not check maturity before assigning outcome grades
  // - Overwrites history on correction instead of preserving prior outcome
  const history = [];
  const queue = {};
  const exceptions = [];

  for (const [id, d] of Object.entries(input.decisions || {})) {
    queue[id] = {
      decision_id: id,
      approved: false,
      execution_total_inr: 0,
      execution_status: "none",
      grade: null,
      review_reason: null
    };
  }

  for (const event of input.events || []) {
    // Naive pass-through (broken)
    history.push({
      event_id: event.event_id,
      decision_id: event.decision_id,
      type: event.type,
      day: event.day,
      grade: event.grade || null,
      supersedes: event.supersedes || null
    });
    const q = queue[event.decision_id];
    if (!q) continue;
    if (event.type === "approve") q.approved = true;
    if (event.type === "execute") q.execution_total_inr += event.amount_inr || 0;
    if (event.type === "outcome") q.grade = event.grade;
    if (event.type === "correction") q.grade = event.grade;
  }

  return {
    history,
    queue: Object.values(queue),
    exceptions
  };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const raw = fs.readFileSync(new URL("./input.json", import.meta.url), "utf8");
  const result = processEvents(JSON.parse(raw));
  console.log(JSON.stringify(result, null, 2));
}
