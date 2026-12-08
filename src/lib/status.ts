import { CLOSED_STATUSES, type Status } from "./work-order";

/** The forward-only status flow. Cancelled is reachable from any open status. */
const NEXT: Record<Status, Status | null> = {
  New: "Scheduled",
  Scheduled: "In Progress",
  "In Progress": "Completed",
  Completed: null,
  Cancelled: null,
};

/** Statuses a work order may be saved with, given its current status (includes staying put). */
export function allowedStatuses(current: Status): Status[] {
  if (CLOSED_STATUSES.includes(current)) return [current];
  const next = NEXT[current];
  return [current, ...(next ? [next] : []), "Cancelled"];
}

/** Returns an error message, or null when the transition is allowed. */
export function transitionError(from: Status, to: Status, hasTechnician: boolean): string | null {
  if (!allowedStatuses(from).includes(to)) {
    if (CLOSED_STATUSES.includes(from)) return `A ${from} work order can't change status`;
    return `Can't move from ${from} to ${to}. Next step is ${NEXT[from]} (or Cancelled)`;
  }
  if (to === "Completed" && !hasTechnician) return "Assign a technician before marking this Completed";
  return null;
}
