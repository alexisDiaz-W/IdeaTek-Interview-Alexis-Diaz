// CSV export of the work order list (pure, so it runs in the browser and in tests).
import Papa from "papaparse";
import { CSV_COLUMNS } from "./csv-import";
import type { Priority, Status } from "./work-order";

export interface Exportable {
  id: string;
  customer: string;
  town: string;
  issue: string;
  priority: Priority;
  status: Status;
  assignedTo: string | null;
  createdDate: string;
  dueDate: string;
}

/**
 * One line per row, in the order given, using the same columns the import reads.
 * Text a spreadsheet would run as a formula is prefixed with an apostrophe.
 */
export function toCsv(rows: readonly Exportable[]): string {
  const data = rows.map((r) => [
    r.id,
    r.customer,
    r.town,
    r.issue,
    r.priority,
    r.status,
    r.assignedTo ?? "",
    r.createdDate,
    r.dueDate,
  ]);
  // Header and rows are passed as one array so an empty list still gets its header line.
  return Papa.unparse([[...CSV_COLUMNS], ...data], { escapeFormulae: true });
}
