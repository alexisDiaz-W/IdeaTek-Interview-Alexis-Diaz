import type { Status } from "./work-order";

/**
 * Status flow: New → Scheduled → In Progress → Completed, one step at a time, forward only.
 * Cancelled can be reached from any other status (including Completed) and is final.
 * Completed additionally requires an assigned technician.
 *
 * The same rules are enforced in Postgres by the `work_orders_status_flow` trigger
 * (drizzle/0003_status_flow_trigger.sql); keep the two in sync.
 */
const NEXT_STEP: Record<Status, Status | null> = {
  New: "Scheduled",
  Scheduled: "In Progress",
  "In Progress": "Completed",
  Completed: null,
  Cancelled: null,
};

/** Statuses a work order can move to from `current` (excluding staying put). */
export function nextStatuses(current: Status): Status[] {
  if (current === "Cancelled") return [];
  const step = NEXT_STEP[current];
  return [...(step ? [step] : []), "Cancelled"];
}

/** Returns why `from → to` is not allowed, or null when it is. */
export function transitionError(from: Status, to: Status, hasTechnician: boolean): string | null {
  if (from === to) return `Work order is already ${from}`;
  if (!nextStatuses(from).includes(to)) {
    if (from === "Cancelled") return "A Cancelled work order can't change status";
    if (from === "Completed") return "A Completed work order can only be Cancelled";
    return `Can't move from ${from} to ${to}. The next step is ${NEXT_STEP[from]} (or Cancelled)`;
  }
  if (to === "Completed" && !hasTechnician) return "Assign a technician before marking this Completed";
  return null;
}
