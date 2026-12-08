import type { WorkOrderInput } from "./validation";

/** Audited fields and the labels the log shows for them. */
export const AUDIT_FIELD_LABELS = {
  status: "Status",
  customer: "Customer",
  town: "Town",
  issue: "Issue",
  priority: "Priority",
  assignedTo: "Technician",
  createdDate: "Created date",
  dueDate: "Due date",
} as const;

export type AuditField = keyof typeof AUDIT_FIELD_LABELS;

export interface AuditChange {
  field: AuditField;
  oldValue: string | null;
  newValue: string | null;
}

/** An editable work order as the log records it: the technician by name, not by user id. */
export type AuditSnapshot = Omit<WorkOrderInput, "assignedToUserId"> & { assignedTo: string | null };

const EDITABLE_FIELDS = ["customer", "town", "issue", "priority", "assignedTo", "createdDate", "dueDate"] as const;

/** One change per editable field whose value differs; saving without changes records nothing. */
export function diffWorkOrder(before: AuditSnapshot, after: AuditSnapshot): AuditChange[] {
  return EDITABLE_FIELDS.filter((field) => before[field] !== after[field]).map((field) => ({
    field,
    oldValue: before[field],
    newValue: after[field],
  }));
}
