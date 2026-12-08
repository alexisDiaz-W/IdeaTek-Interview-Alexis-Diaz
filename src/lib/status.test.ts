import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { nextStatuses, transitionError } from "./status";
import { STATUSES, type Status } from "./work-order";

describe("status flow", () => {
  it("only allows one forward step, plus Cancelled", () => {
    assert.deepEqual(nextStatuses("New"), ["Scheduled", "Cancelled"]);
    assert.deepEqual(nextStatuses("Scheduled"), ["In Progress", "Cancelled"]);
    assert.deepEqual(nextStatuses("In Progress"), ["Completed", "Cancelled"]);
    assert.deepEqual(nextStatuses("Completed"), ["Cancelled"]);
    assert.deepEqual(nextStatuses("Cancelled"), []);
  });

  it("allows Cancelled from every status except Cancelled", () => {
    for (const from of STATUSES.filter((s) => s !== "Cancelled")) {
      assert.equal(transitionError(from, "Cancelled", false), null, `${from} -> Cancelled`);
    }
    assert.match(transitionError("Cancelled", "Cancelled", true)!, /already/);
  });

  it("rejects skipping steps and moving backwards", () => {
    const bad: [Status, Status][] = [
      ["New", "In Progress"],
      ["New", "Completed"],
      ["Scheduled", "Completed"],
      ["Scheduled", "New"],
      ["In Progress", "Scheduled"],
      ["Completed", "In Progress"],
      ["Cancelled", "New"],
    ];
    for (const [from, to] of bad) assert.ok(transitionError(from, to, true), `${from} -> ${to} should fail`);
  });

  it("requires a technician to complete", () => {
    assert.match(transitionError("In Progress", "Completed", false)!, /technician/i);
    assert.equal(transitionError("In Progress", "Completed", true), null);
  });

  it("matches the transitions allowed by the database trigger", () => {
    // Keep in sync with drizzle/0003_status_flow_trigger.sql
    const dbAllowed = new Set(["New>Scheduled", "Scheduled>In Progress", "In Progress>Completed"]);
    for (const from of STATUSES) {
      for (const to of STATUSES) {
        if (from === to) continue;
        const db = dbAllowed.has(`${from}>${to}`) || (to === "Cancelled" && from !== "Cancelled");
        assert.equal(transitionError(from, to, true) === null, db, `${from} -> ${to}`);
      }
    }
  });
});
