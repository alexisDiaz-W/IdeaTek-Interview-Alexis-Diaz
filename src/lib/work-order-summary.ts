// Headline numbers for the work order list (pure, so it runs in the browser and in tests).
import { STATUSES, type Status } from "./work-order";

export interface Summarizable {
  status: Status;
  pastDue: boolean;
  createdDate: string;
  /** Central-time date (YYYY-MM-DD) the order was completed; null when unknown. */
  completedDate: string | null;
}

export interface WorkOrderSummary {
  byStatus: Record<Status, number>;
  pastDue: number;
  /** Null when no Completed order has a completion date. */
  averageDaysOpen: number | null;
  /** Completed orders left out of the average because their completion date is unknown. */
  completedWithoutDate: number;
}

const DAY_MS = 24 * 60 * 60 * 1000;

/** Calendar days from created to completed; a same-day completion is 0. */
const daysBetween = (from: string, to: string) => (Date.parse(to) - Date.parse(from)) / DAY_MS;

export function summarize(rows: readonly Summarizable[]): WorkOrderSummary {
  const byStatus = Object.fromEntries(STATUSES.map((s) => [s, 0])) as Record<Status, number>;
  let pastDue = 0;
  let totalDays = 0;
  let measured = 0;
  let completedWithoutDate = 0;

  for (const row of rows) {
    byStatus[row.status]++;
    if (row.pastDue) pastDue++;
    if (row.status !== "Completed") continue;
    if (row.completedDate === null) {
      completedWithoutDate++;
    } else {
      totalDays += daysBetween(row.createdDate, row.completedDate);
      measured++;
    }
  }

  return { byStatus, pastDue, averageDaysOpen: measured ? totalDays / measured : null, completedWithoutDate };
}
