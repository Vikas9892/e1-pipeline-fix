# E1 Decision Pipeline

A dependency-free Node.js implementation of the E1 decision-event pipeline. It processes decision events, produces an append-only event history and a per-decision summary, and reports invalid or conflicting input.

## Requirements

- Node.js 20 or later
- No third-party packages or network access required

## Run

```bash
node test.js
node pipeline.js
```

`pipeline.js` reads `input.json`, prints the result, and writes the formatted output to `output.json`. The test suite covers the supplied cases and additional edge cases.

## Processing behavior

- **Event IDs:** Structurally identical replays are ignored. If an event ID is reused with a different payload, the conflict is reported and the first payload is retained.
- **History:** Valid events are recorded once, in arrival order. Corrections are appended; they do not modify the original outcome row.
- **Notes:** Notes remain in history but do not affect decision state.
- **Maturity and grades:** A decision is graded only when `assessment_day >= maturity_day`. Eligible outcomes are dated on or before the assessment day. A valid correction can supersede an earlier outcome for the selected grade.
- **Corrections:** A correction must reference an earlier outcome for the same decision and fall between the outcome day and assessment day, inclusive. Invalid correction targets are reported.
- **Review reasons:** The pipeline reports `immature` first, then `unapproved` for unapproved execution or outcome activity, then `over_target` when approved execution exceeds the target.
- **Invalid events:** Unknown event types and malformed events are reported as exceptions and excluded from processing.

Approval and execution events count regardless of their event day; the assessment-day cutoff applies to grades.

## Files

- `pipeline.js` — pipeline implementation and command-line entry point
- `input.json` — sample assessment input
- `output.json` — generated sample result
- `schema.json` — output shape
- `test.js` — assertions for provided scenarios and edge cases
- `test-log.txt` — sample successful test run
