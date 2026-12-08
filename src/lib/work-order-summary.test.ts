import test from "node:test";
import assert from "node:assert/strict";
import { summarize, type Summarizable } from "./work-order-summary";

const row = (over: Partial<Summarizable> = {}): Summarizable => ({
  status: "New",
  pastDue: false,
  createdDate: "2026-11-01",
  completedDate: null,
  ...over,
});

test("counts every status, including those with no orders, and past due orders", () => {
  const summary = summarize([row({ pastDue: true }), row(), row({ status: "Scheduled", pastDue: true })]);
  assert.deepEqual(summary.byStatus, { New: 2, Scheduled: 1, "In Progress": 0, Completed: 0, Cancelled: 0 });
  assert.equal(summary.pastDue, 2);
});

test("averages calendar days open over Completed orders with a completion date", () => {
  const summary = summarize([
    row({ status: "Completed", completedDate: "2026-11-01" }),
    row({ status: "Completed", completedDate: "2026-11-04" }),
    row({ status: "Completed" }),
    // Cancelled after completion keeps its date but no longer counts.
    row({ status: "Cancelled", completedDate: "2026-11-30" }),
  ]);
  assert.equal(summary.averageDaysOpen, 1.5);
  assert.equal(summary.completedWithoutDate, 1);
});

test("has no average when no completion date is known", () => {
  assert.equal(summarize([]).averageDaysOpen, null);
  assert.equal(summarize([row({ status: "Completed" })]).averageDaysOpen, null);
});
