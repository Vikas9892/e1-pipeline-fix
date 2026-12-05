# E1 Broken Pipeline: fix

Node.js 20+ with no dependencies and no network access.

```bash
node test.js        # 12 provided tests + 1 edge-case block
node pipeline.js    # prints the result and writes output.json
```

## What I changed

**Dedup.** Each event is turned into a canonical string: object keys are sorted recursively, arrays keep their order, and values keep their JSON types, so `1` and `"1"` are different. The first event with a given `event_id` wins. An identical replay is dropped silently. A different payload under the same ID is reported as `conflicting_event_payload` and never overwrites the first.

**Notes.** A note is kept in history and does nothing else. Note text is never read, so instructions inside it do nothing. input.json gives 9 history rows.

**Maturity.** If `assessment_day < maturity_day`, grade is null and the reason is `immature`. Otherwise the grade candidates are outcomes with `day <= assessment_day` plus valid corrections. They're sorted by day, ties go to arrival order, and the last one wins. Review reasons are checked in this order: immature, then unapproved (spend or an outcome without approval), then over_target (strictly above target).

**Corrections.** A correction is valid when its target is an outcome that arrived earlier, belongs to the same decision, and has `outcome.day <= correction.day <= assessment_day`. A failing correction is logged as `invalid_correction_target`. Corrections on an immature decision are just held, with no exception, because `immature` already flags the decision.

**History.** History is append-only, in arrival order, one row per unique valid event. A correction never edits the outcome row it replaces.

**Bad input.** Unknown types and malformed events (unknown decision, bad day, amount or grade) are reported as exceptions and never touch state.

Execute and approve events count on any day; only grades are limited by day.
