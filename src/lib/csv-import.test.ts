import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { processCsv, toRawRow, validateRow } from "./csv-import";

const ctx = () => ({ existingIds: new Set<string>(), technicians: new Map([["t. nguyen", 1], ["d. ortiz", 2]]) });

describe("CSV import of the sample file", () => {
  const result = processCsv(readFileSync("example_ideatek_data.csv", "utf8"), ctx());

  it("accepts the clean and fixable rows", () => {
    assert.deepEqual(result.accepted.map((r) => r.id), ["WO-1001", "WO-1002", "WO-1003", "WO-1004", "WO-1006", "WO-1009"]);
    const wo1006 = result.accepted.find((r) => r.id === "WO-1006")!;
    assert.equal(wo1006.status, "In Progress");
    assert.equal(wo1006.dueDate, "2026-11-08");
  });

  it("rejects rule-breaking rows with reasons", () => {
    const byRow = Object.fromEntries(result.rejected.map((r) => [r.rowNumber, r.reasons.join(" | ")]));
    assert.match(byRow[6], /Priority is required/);
    assert.match(byRow[8], /Duplicate id WO-1002/);
    assert.match(byRow[9], /technician/);
    assert.match(byRow[11], /before created/);
    assert.equal(result.rejected.length, 4);
  });

  it("rejects ids that already exist", () => {
    const again = processCsv("id,customer,town,issue,priority,status,assigned_to,created,due\nWO-1001,A,B,C,High,New,,2026-11-01,2026-11-02\n", {
      ...ctx(),
      existingIds: new Set(["WO-1001"]),
    });
    assert.match(again.rejected[0].reasons[0], /already exists/);
  });
});

describe("fixing a rejected row", () => {
  const rejected = processCsv(readFileSync("example_ideatek_data.csv", "utf8"), ctx()).rejected;
  const missingPriority = toRawRow(rejected.find((r) => r.rowNumber === 6)!.raw);

  it("reports which field is wrong", () => {
    const { row, issues } = validateRow(missingPriority, ctx());
    assert.equal(row, undefined);
    assert.deepEqual(issues, [{ field: "priority", message: "Priority is required" }]);
  });

  it("accepts the row once corrected", () => {
    const { row, issues } = validateRow({ ...missingPriority, priority: "Low" }, ctx());
    assert.deepEqual(issues, []);
    assert.equal(row?.id, "WO-1005");
    assert.equal(row?.assignedToUserId, 2);
  });

  it("ignores values that are not strings", () => {
    assert.equal(toRawRow({ id: 5, town: "Inman" }).id, "");
    assert.equal(toRawRow(null).town, "");
  });
});
