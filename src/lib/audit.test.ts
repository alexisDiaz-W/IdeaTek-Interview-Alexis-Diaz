import assert from "node:assert/strict";
import { test } from "node:test";
import { diffWorkOrder, type AuditSnapshot } from "./audit";

const order: AuditSnapshot = {
  customer: "Acme Co",
  town: "Buhler",
  issue: "No signal",
  priority: "Medium",
  assignedTo: "T. Nguyen",
  createdDate: "2026-11-01",
  dueDate: "2026-11-08",
};

test("an unchanged work order records nothing", () => {
  assert.deepEqual(diffWorkOrder(order, { ...order }), []);
});

test("each changed field records its old and new value", () => {
  assert.deepEqual(diffWorkOrder(order, { ...order, priority: "High", dueDate: "2026-11-10" }), [
    { field: "priority", oldValue: "Medium", newValue: "High" },
    { field: "dueDate", oldValue: "2026-11-08", newValue: "2026-11-10" },
  ]);
});

test("removing the technician records an empty new value", () => {
  assert.deepEqual(diffWorkOrder(order, { ...order, assignedTo: null }), [
    { field: "assignedTo", oldValue: "T. Nguyen", newValue: null },
  ]);
});
