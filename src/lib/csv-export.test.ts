import test from "node:test";
import assert from "node:assert/strict";
import { toCsv, type Exportable } from "./csv-export";
import { processCsv } from "./csv-import";

const row = (over: Partial<Exportable> = {}): Exportable => ({
  id: "WO-1",
  customer: "J. Alvarez",
  town: "Buhler",
  issue: "Slow speeds",
  priority: "Low",
  status: "New",
  assignedTo: null,
  createdDate: "2026-11-01",
  dueDate: "2026-11-10",
  ...over,
});

const HEADER = "id,customer,town,issue,priority,status,assigned_to,created,due";

test("exports rows the import can read back, keeping order and special characters", () => {
  const csv = toCsv([
    row({ id: "WO-2", customer: 'Smith, "Jo"', issue: "Line 1\nLine 2", status: "In Progress", assignedTo: "T. Nguyen" }),
    row(),
  ]);
  const result = processCsv(csv, { existingIds: new Set(), technicians: new Map([["t. nguyen", 7]]) });

  assert.deepEqual(result.rejected, []);
  assert.deepEqual(result.accepted.map((r) => r.id), ["WO-2", "WO-1"]);
  assert.equal(result.accepted[0].customer, 'Smith, "Jo"');
  assert.equal(result.accepted[0].issue, "Line 1\nLine 2");
  assert.equal(result.accepted[0].assignedToUserId, 7);
  assert.equal(result.accepted[1].assignedToUserId, null);
});

test("an empty list still has a header line", () => {
  assert.equal(toCsv([]).trim(), HEADER);
});

test("neutralizes spreadsheet formulas", () => {
  const [, line] = toCsv([row({ customer: "=1+1", issue: "@SUM(A1)" })]).split("\r\n");
  assert.ok(line.includes("'=1+1"));
  assert.ok(line.includes("'@SUM(A1)"));
});
