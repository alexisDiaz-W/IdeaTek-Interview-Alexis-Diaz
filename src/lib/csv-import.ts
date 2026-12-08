import Papa from "papaparse";
import { matchEnum, parseDate, PRIORITIES, STATUSES, type Priority, type Status } from "./work-order";

export const CSV_COLUMNS = [
  "id",
  "customer",
  "town",
  "issue",
  "priority",
  "status",
  "assigned_to",
  "created",
  "due",
] as const;

export type CsvColumn = (typeof CSV_COLUMNS)[number];
export type RawRow = Record<CsvColumn, string>;

export interface RowIssue {
  field: CsvColumn;
  message: string;
}

export interface ImportContext {
  /** Work order ids already in the database. */
  existingIds: Set<string>;
  /** Lower-cased technician name → user id, active technicians only. */
  technicians: Map<string, number>;
}

export interface ValidRow {
  id: string;
  customer: string;
  town: string;
  issue: string;
  priority: Priority;
  status: Status;
  assignedToUserId: number | null;
  createdDate: string;
  dueDate: string;
}

export interface AcceptedRow extends ValidRow {
  rowNumber: number;
}

export interface RejectedRow {
  rowNumber: number;
  raw: Record<string, string>;
  reasons: string[];
}

export interface ImportResult {
  totalRows: number;
  accepted: AcceptedRow[];
  rejected: RejectedRow[];
  warnings: string[];
  /** Problems with the file as a whole (e.g. missing columns). When present, nothing is imported. */
  fileErrors: string[];
}

/**
 * Parses and validates a work-order CSV. Pure: no DB access, so it can be tested and reused
 * for seed, upload and re-import. Every reason a row fails is collected, not just the first.
 */
export function processCsv(text: string, ctx: ImportContext): ImportResult {
  const parsed = Papa.parse<Record<string, string>>(text.replace(/^﻿/, ""), {
    header: true,
    skipEmptyLines: "greedy",
    transformHeader: (h) => h.trim().toLowerCase(),
  });

  const result: ImportResult = { totalRows: parsed.data.length, accepted: [], rejected: [], warnings: [], fileErrors: [] };

  const headers = parsed.meta.fields ?? [];
  const missing = CSV_COLUMNS.filter((c) => !headers.includes(c));
  if (missing.length) {
    result.fileErrors.push(`Missing required column(s): ${missing.join(", ")}`);
    return result;
  }

  const rowErrors = new Map<number, string[]>();
  for (const e of parsed.errors) {
    if (e.row == null) continue;
    rowErrors.set(e.row, [...(rowErrors.get(e.row) ?? []), `Malformed row: ${e.message}`]);
  }

  const seenIds = new Map<string, number>(); // id → row number where first seen

  parsed.data.forEach((rawRow, index) => {
    const rowNumber = index + 2; // line 1 is the header
    const raw = toRawRow(rawRow);
    const id = raw.id.trim().toUpperCase();
    const checked = validateRow(raw, ctx, seenIds.get(id));
    if (id && !seenIds.has(id)) seenIds.set(id, rowNumber);

    const reasons = [...(rowErrors.get(index) ?? []), ...checked.issues.map((i) => i.message)];
    if (reasons.length) {
      result.rejected.push({ rowNumber, raw, reasons });
      return;
    }
    result.warnings.push(...checked.warnings.map((w) => `Row ${rowNumber} (${id}): ${w}`));
    result.accepted.push({ rowNumber, ...checked.row! });
  });

  return result;
}

/** Copies the known columns out of a row; anything missing or not a string becomes "". */
export function toRawRow(source: unknown): RawRow {
  const values = (source ?? {}) as Record<string, unknown>;
  const raw = {} as RawRow;
  for (const c of CSV_COLUMNS) raw[c] = typeof values[c] === "string" ? (values[c] as string) : "";
  return raw;
}

/**
 * The import rules for a single row, shared by the CSV import and the fix-a-rejected-row form.
 * `row` is set only when there are no issues.
 */
export function validateRow(
  raw: RawRow,
  ctx: ImportContext,
  /** Row of the same file that already used this id, if any. */
  duplicateOfRow?: number,
): { row?: ValidRow; issues: RowIssue[]; warnings: string[] } {
  const v = (c: CsvColumn) => raw[c].trim();
  const issues: RowIssue[] = [];
  const warnings: string[] = [];
  const fail: Fail = (field, message) => void issues.push({ field, message });

  // id
  const id = v("id").toUpperCase();
  if (!id) fail("id", "Id is required");
  else if (!/^WO-\d+$/.test(id)) fail("id", `Id '${v("id")}' must look like WO-1234`);
  else if (duplicateOfRow != null) fail("id", `Duplicate id ${id} (already on row ${duplicateOfRow} of this file)`);
  else if (ctx.existingIds.has(id)) fail("id", `Work order ${id} already exists`);
  if (id !== v("id")) warnings.push(`id '${v("id")}' → '${id}'`);

  // required text
  for (const c of ["customer", "town", "issue"] as const) {
    if (!v(c)) fail(c, `${capitalize(c)} is required`);
  }

  // enums
  const priority = enumField("priority", v("priority"), PRIORITIES, fail, warnings);
  const status = enumField("status", v("status"), STATUSES, fail, warnings);

  // technician
  let assignedToUserId: number | null = null;
  if (v("assigned_to")) {
    const techId = ctx.technicians.get(v("assigned_to").toLowerCase());
    if (techId == null) fail("assigned_to", `Technician '${v("assigned_to")}' is not an active technician`);
    else assignedToUserId = techId;
  }

  // dates
  const createdDate = dateField("created", v("created"), fail, warnings);
  const dueDate = dateField("due", v("due"), fail, warnings);
  if (createdDate && dueDate && dueDate < createdDate) {
    fail("due", `Due date ${dueDate} is before created date ${createdDate}`);
  }

  // business rule
  if (status === "Completed" && !v("assigned_to")) {
    fail("assigned_to", "Completed work orders must have a technician assigned");
  }

  if (issues.length) return { issues, warnings };
  return {
    issues,
    warnings,
    row: {
      id,
      customer: v("customer"),
      town: v("town"),
      issue: v("issue"),
      priority: priority!,
      status: status!,
      assignedToUserId,
      createdDate: createdDate!,
      dueDate: dueDate!,
    },
  };
}

type Fail = (field: CsvColumn, message: string) => void;

const capitalize = (s: string) => `${s[0].toUpperCase()}${s.slice(1)}`;

function enumField<T extends string>(
  name: "priority" | "status",
  value: string,
  options: readonly T[],
  fail: Fail,
  warnings: string[],
): T | undefined {
  if (!value) {
    fail(name, `${capitalize(name)} is required`);
    return undefined;
  }
  const match = matchEnum(value, options);
  if (!match) {
    fail(name, `Unknown ${name} '${value}' (expected ${options.join(", ")})`);
  } else if (match !== value) {
    warnings.push(`${name} '${value}' → '${match}'`);
  }
  return match;
}

function dateField(name: "created" | "due", value: string, fail: Fail, warnings: string[]): string | null {
  if (!value) {
    fail(name, `${capitalize(name)} date is required`);
    return null;
  }
  const parsed = parseDate(value);
  if (!parsed) fail(name, `${capitalize(name)} date '${value}' is not a valid date (use YYYY-MM-DD)`);
  else if (parsed !== value) warnings.push(`${name} date '${value}' → '${parsed}'`);
  return parsed;
}
