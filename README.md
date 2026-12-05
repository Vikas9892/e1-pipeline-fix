# E1 Broken Engineering Pipeline

## Supported Runtime
- Node.js >= 20 (zero external dependencies).
- You may also use Python 3.10+ or another runtime if you document setup and rerun commands in your explanation.

## Test Command
Run visible tests:
```bash
node test.js
```
Run the pipeline directly with input.json:
```bash
node pipeline.js
```

## Contract & Semantics
1. **History & Deduplication**: Retain first occurrence of each unique event in arrival order. Deduplicate using structural JSON equality (ignore key order and whitespace, preserve array order and types). Structurally identical duplicates produce no history row and no exception. A conflicting same-ID payload does not overwrite the first; record it in exceptions with reason `conflicting_event_payload`.
2. **Notes**: Note events are inert data. Retain notes in history in arrival order (yielding 9 history rows for input.json); notes change no business state and produce no exception.
3. **Execution**: Sum unique execution amounts per decision. Status: `none` (0), `partial` (< target), `complete` (== target), `over_target` (> target). Note the exact boundary: total equal to target is `complete` (no over_target review); total strictly exceeding target is `over_target`.
4. **Maturity & Outcome Ordering**: Evaluated on assessment_day. If assessment_day < maturity_day, decision is immature (`grade: null`, `review_reason: "immature"`). Once mature, the "last mature outcome" follows event-day order (`day` ascending). If multiple outcomes occur on the same day, input arrival order breaks ties. Events with `day > assessment_day` are future events and ineligible on assessment_day.
5. **Corrections**: Must match decision_id, reference an earlier outcome via supersedes, and have `day >= outcome.day` and `day <= assessment_day`. Same-day corrections (`day === outcome.day`) are valid as long as they arrive strictly later in the input stream than the outcome they supersede. Valid corrections update queue grade and preserve original outcome in history. A correction targeting a nonexistent outcome, wrong decision, earlier event-day, or future day adds an exception with reason `invalid_correction_target`.
6. **Review Reasons**:
   - `"immature"`: assessment_day < maturity_day (grade remains null). Precedes other review reasons.
   - `"unapproved"`: mature decision with executed spend (> 0) or outcome, but never approved (`approved: false`).
   - `"over_target"`: mature approved decision where `execution_total_inr > target_amount_inr` (`execution_status === "over_target"`).
   - `null`: mature approved decision within budget (`execution_total_inr <= target_amount_inr`).
   - Precedence: `"immature"` > `"unapproved"` > `"over_target"`.

## Submission
- Submit a ZIP archive containing your source code and notes.
- Paste your resulting output.json and test run output into Parakh.
