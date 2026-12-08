import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { validateWorkOrderInput } from "./validation";

const base = {
  customer: "Acme Co",
  town: "Newton",
  issue: "Fiber cut",
  priority: "High",
  assignedToUserId: null,
  createdDate: "2026-12-01",
  dueDate: "2026-12-05",
};
const errors = (patch: object, status: "New" | "Completed" = "New") => {
  const r = validateWorkOrderInput({ ...base, ...patch }, status);
  return r.ok ? {} : r.fieldErrors;
};

describe("work order validation", () => {
  it("accepts a valid work order", () => assert.deepEqual(errors({}), {}));
  it("requires text fields", () => {
    assert.deepEqual(Object.keys(errors({ customer: " ", town: "", issue: "" })).sort(), ["customer", "issue", "town"]);
  });
  it("requires a known priority", () => assert.ok(errors({ priority: "" }).priority));
  it("rejects impossible dates", () => assert.ok(errors({ dueDate: "2026-02-30" }).dueDate));
  it("rejects due before created", () => assert.match(errors({ dueDate: "2026-11-30" }).dueDate!, /before/));
  it("won't let a Completed order lose its technician", () => {
    assert.ok(errors({ assignedToUserId: null }, "Completed").assignedToUserId);
    assert.deepEqual(errors({ assignedToUserId: 3 }, "Completed"), {});
  });
});
