import test from "node:test";
import assert from "node:assert/strict";
import { filterAndSort, NO_FILTERS, townOptions, type Filterable, type WorkOrderFilters } from "./work-order-filter";
import { isPastDue, STATUSES } from "./work-order";

const row = (id: string, over: Partial<Filterable> = {}): Filterable => ({
  id,
  customer: "J. Alvarez",
  town: "Buhler",
  issue: "Slow speeds",
  priority: "Low",
  status: "New",
  assignedTo: null,
  dueDate: "2026-11-10",
  ...over,
});

const rows = [
  row("WO-1", { dueDate: "2026-11-12", priority: "High" }),
  row("WO-2", { town: "Newton", status: "Scheduled", assignedTo: "T. Nguyen", dueDate: "2026-11-04" }),
  row("WO-3", { town: "buhler ", customer: "Maple Dental", issue: "Fiber cut" }),
];

const ids = (filters: Partial<WorkOrderFilters>, latestDueFirst?: boolean) =>
  filterAndSort(rows, { ...NO_FILTERS, ...filters }, latestDueFirst).map((r) => r.id);

test("sorts by due date in either direction without mutating the input", () => {
  assert.deepEqual(ids({}), ["WO-2", "WO-3", "WO-1"]);
  assert.deepEqual(ids({}, true), ["WO-1", "WO-3", "WO-2"]);
  assert.equal(rows[0].id, "WO-1");
});

test("search ignores case, covers the text columns and requires every word", () => {
  assert.deepEqual(ids({ search: "  MAPLE " }), ["WO-3"]);
  assert.deepEqual(ids({ search: "nguyen" }), ["WO-2"]);
  assert.deepEqual(ids({ search: "wo-1" }), ["WO-1"]);
  assert.deepEqual(ids({ search: "fiber buhler" }), ["WO-3"]);
  assert.deepEqual(ids({ search: "fiber newton" }), []);
});

test("filters match any selected value and combine with each other", () => {
  assert.deepEqual(ids({ statuses: ["New", "Scheduled"] }), ["WO-2", "WO-3", "WO-1"]);
  assert.deepEqual(ids({ towns: ["Buhler"] }), ["WO-3", "WO-1"]);
  assert.deepEqual(ids({ towns: ["Buhler"], priorities: ["High"] }), ["WO-1"]);
  assert.deepEqual(ids({ towns: ["Newton"], search: "maple" }), []);
});

test("town options are distinct regardless of case and spacing", () => {
  assert.deepEqual(townOptions(rows), ["Buhler", "Newton"]);
});

test("past due means due before today and not Completed or Cancelled", () => {
  const today = "2026-11-10";
  const flagged = STATUSES.filter((s) => isPastDue("2026-11-09", s, today));
  assert.deepEqual(flagged, ["New", "Scheduled", "In Progress"]);
  assert.equal(isPastDue(today, "New", today), false);
});
