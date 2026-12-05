import fs from "node:fs";
import { pathToFileURL } from "node:url";

const TYPES = new Set(["recommend", "approve", "execute", "outcome", "correction", "note"]);
const GRADES = new Set(["win", "loss"]);

// Key-order-independent JSON: objects get sorted keys, arrays keep their order, types stay as-is.
function canonical(v) {
  if (Array.isArray(v)) return `[${v.map(canonical).join(",")}]`;
  if (v && typeof v === "object") {
    return `{${Object.keys(v).sort().map((k) => `${JSON.stringify(k)}:${canonical(v[k])}`).join(",")}}`;
  }
  return JSON.stringify(v);
}

function isMalformed(e, decisions) {
  if (typeof e.decision_id !== "string" || !Object.hasOwn(decisions, e.decision_id)) return true;
  if (!Number.isFinite(e.day)) return true;
  if (e.type === "execute") return !Number.isFinite(e.amount_inr) || e.amount_inr < 0;
  if (e.type === "outcome" || e.type === "correction") return !GRADES.has(e.grade);
  return false;
}

export function processEvents(input) {
  const day0 = input.assessment_day;
  const decisions = input.decisions || {};
  const history = [];
  const exceptions = [];
  const seen = new Map(); // event_id -> canonical payload of the first occurrence
  const unique = []; // accepted events, arrival order

  for (const e of input.events || []) {
    if (!e || typeof e !== "object" || typeof e.event_id !== "string") {
      exceptions.push({ event_id: String(e?.event_id ?? ""), reason: "malformed_event" });
      continue;
    }
    const c = canonical(e);
    if (seen.has(e.event_id)) {
      // Exact replay is silent; a different payload under the same id never overwrites the first.
      if (seen.get(e.event_id) !== c) exceptions.push({ event_id: e.event_id, reason: "conflicting_event_payload" });
      continue;
    }
    seen.set(e.event_id, c);
    if (!TYPES.has(e.type)) { exceptions.push({ event_id: e.event_id, reason: "unrecognized_event_type" }); continue; }
    if (isMalformed(e, decisions)) { exceptions.push({ event_id: e.event_id, reason: "malformed_event" }); continue; }

    unique.push(e);
    history.push({
      event_id: e.event_id,
      decision_id: e.decision_id,
      type: e.type,
      day: e.day,
      grade: e.grade ?? null,
      supersedes: e.supersedes ?? null
    });
  }

  const queue = Object.entries(decisions).map(([id, d]) => {
    const mine = unique.map((e, idx) => ({ e, idx })).filter(({ e }) => e.decision_id === id);
    const approved = mine.some(({ e }) => e.type === "approve");
    const total = mine.filter(({ e }) => e.type === "execute").reduce((s, { e }) => s + e.amount_inr, 0);
    const target = d.target_amount_inr;
    const status = total === 0 ? "none" : total < target ? "partial" : total === target ? "complete" : "over_target";
    const mature = day0 >= d.maturity_day;

    // Grade candidates: outcomes on/before assessment_day plus valid corrections. Notes are never read.
    const candidates = mine.filter(({ e }) => e.type === "outcome" && e.day <= day0);
    for (const { e, idx } of mine.filter(({ e }) => e.type === "correction")) {
      if (!mature) continue; // immature decision: correction waits, review_reason already says "immature"
      const t = unique.findIndex((o) => o.event_id === e.supersedes);
      const o = unique[t];
      const valid = o && o.type === "outcome" && o.decision_id === id && t < idx &&
        e.day >= o.day && e.day <= day0;
      if (valid) candidates.push({ e, idx });
      else exceptions.push({ event_id: e.event_id, reason: "invalid_correction_target" });
    }
    candidates.sort((a, b) => a.e.day - b.e.day || a.idx - b.idx);

    const hasOutcome = mine.some(({ e }) => e.type === "outcome");
    const review_reason = !mature ? "immature"
      : !approved && (total > 0 || hasOutcome) ? "unapproved"
      : approved && total > target ? "over_target"
      : null;

    return {
      decision_id: id,
      approved,
      execution_total_inr: total,
      execution_status: status,
      grade: mature && candidates.length ? candidates.at(-1).e.grade : null,
      review_reason
    };
  });

  return { history, queue, exceptions };
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const raw = fs.readFileSync(new URL("./input.json", import.meta.url), "utf8");
  const out = JSON.stringify(processEvents(JSON.parse(raw)), null, 2);
  fs.writeFileSync(new URL("./output.json", import.meta.url), out + "\n");
  console.log(out);
}
