// Search, filtering and sorting for the work order list (pure, so it runs in the browser and in tests).
import type { Priority, Status } from "./work-order";

export interface Filterable {
  id: string;
  customer: string;
  town: string;
  issue: string;
  priority: Priority;
  status: Status;
  assignedTo: string | null;
  dueDate: string;
}

/** An empty list means "any". */
export interface WorkOrderFilters {
  search: string;
  statuses: readonly string[];
  towns: readonly string[];
  priorities: readonly string[];
}

export const NO_FILTERS: WorkOrderFilters = { search: "", statuses: [], towns: [], priorities: [] };

// Town is free text, so "buhler" and "Buhler " are the same town.
const townKey = (town: string) => town.trim().toLowerCase();

/** One entry per distinct town, alphabetical. */
export function townOptions(rows: readonly Filterable[]): string[] {
  const towns = new Map<string, string>();
  for (const { town } of rows) {
    if (!towns.has(townKey(town))) towns.set(townKey(town), town.trim());
  }
  return [...towns.values()].sort((a, b) => a.localeCompare(b));
}

/**
 * Rows matching every filter, ordered by due date (ties by ID).
 * Search is case-insensitive over ID, customer, town, issue and technician; every word must appear.
 */
export function filterAndSort<T extends Filterable>(
  rows: readonly T[],
  filters: WorkOrderFilters,
  latestDueFirst = false,
): T[] {
  const words = filters.search.toLowerCase().split(/\s+/).filter(Boolean);
  const towns = filters.towns.map(townKey);
  const direction = latestDueFirst ? -1 : 1;

  return rows
    .filter((row) => {
      if (filters.statuses.length && !filters.statuses.includes(row.status)) return false;
      if (filters.priorities.length && !filters.priorities.includes(row.priority)) return false;
      if (towns.length && !towns.includes(townKey(row.town))) return false;
      const text = [row.id, row.customer, row.town, row.issue, row.assignedTo ?? ""].join("\n").toLowerCase();
      return words.every((word) => text.includes(word));
    })
    .sort((a, b) => direction * a.dueDate.localeCompare(b.dueDate) || a.id.localeCompare(b.id));
}
