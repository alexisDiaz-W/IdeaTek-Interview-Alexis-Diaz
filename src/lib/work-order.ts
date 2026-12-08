// Shared constants and pure helpers for work orders (safe to import from client and server).

export const PRIORITIES = ["Low", "Medium", "High"] as const;
export const STATUSES = ["New", "Scheduled", "In Progress", "Completed", "Cancelled"] as const;

export type Priority = (typeof PRIORITIES)[number];
export type Status = (typeof STATUSES)[number];

export const CLOSED_STATUSES: readonly Status[] = ["Completed", "Cancelled"];

/** Case/whitespace-insensitive match against a fixed list, e.g. "in  progress" → "In Progress". */
export function matchEnum<T extends string>(value: string, options: readonly T[]): T | undefined {
  const key = value.trim().replace(/\s+/g, " ").toLowerCase();
  return options.find((o) => o.toLowerCase() === key);
}

/** Parses YYYY-MM-DD or MM/DD/YYYY into canonical YYYY-MM-DD; returns null if not a real calendar date. */
export function parseDate(value: string): string | null {
  const v = value.trim();
  let y: number, m: number, d: number;
  let match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(v);
  if (match) {
    [y, m, d] = [Number(match[1]), Number(match[2]), Number(match[3])];
  } else if ((match = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(v))) {
    [m, d, y] = [Number(match[1]), Number(match[2]), Number(match[3])];
  } else {
    return null;
  }
  const dt = new Date(Date.UTC(y, m - 1, d));
  if (dt.getUTCFullYear() !== y || dt.getUTCMonth() !== m - 1 || dt.getUTCDate() !== d) return null;
  return dt.toISOString().slice(0, 10);
}

/** Today's date (YYYY-MM-DD) for the field team, who work in Kansas (Central time). */
export function todayLocal(now: Date = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "America/Chicago" }).format(now);
}

export function isPastDue(dueDate: string, status: Status, today: string = todayLocal()): boolean {
  return dueDate < today && !CLOSED_STATUSES.includes(status);
}
