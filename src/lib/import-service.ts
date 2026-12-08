import { readFile } from "node:fs/promises";
import path from "node:path";
import { and, eq } from "drizzle-orm";
import { getDb } from "@/db";
import { importBatches, importRejections, users, workOrderAssignments, workOrders } from "@/db/schema";
import { processCsv, type ImportResult, type ValidRow } from "./csv-import";

export const SAMPLE_CSV_FILENAME = "example_ideatek_data.csv";

/** Users the app needs to exist before the sample data can be loaded. */
const DEFAULT_USERS = [
  { name: "Dana Dispatcher", role: "dispatcher" },
  { name: "Avery Admin", role: "admin" },
  { name: "T. Nguyen", role: "technician" },
  { name: "D. Ortiz", role: "technician" },
] as const;

export async function ensureDefaultUsers() {
  await getDb().insert(users).values([...DEFAULT_USERS]).onConflictDoNothing({ target: users.name });
}

type Db = ReturnType<typeof getDb>;
type Tx = Parameters<Parameters<Db["transaction"]>[0]>[0];

/** Stores validated rows, opening an assignment span for those that have a technician. */
export async function insertImportedWorkOrders(tx: Tx, rows: ValidRow[], actor: string) {
  if (!rows.length) return;
  await tx.insert(workOrders).values(
    rows.map((r) => ({
      id: r.id,
      customer: r.customer,
      town: r.town,
      issue: r.issue,
      priority: r.priority,
      status: r.status,
      assignedToUserId: r.assignedToUserId,
      createdDate: r.createdDate,
      dueDate: r.dueDate,
      // The CSV carries no completion date, so it stays unknown for imported Completed rows.
      completedAt: null,
    })),
  );
  const assigned = rows.filter((r) => r.assignedToUserId != null);
  if (assigned.length) {
    await tx.insert(workOrderAssignments).values(
      assigned.map((r) => ({ workOrderId: r.id, technicianUserId: r.assignedToUserId!, assignedBy: actor })),
    );
  }
}

export interface ImportSummary extends ImportResult {
  batchId: number | null;
}

/** Validates a CSV and stores accepted work orders and rejected rows in one transaction. */
export async function importCsv(
  text: string,
  opts: { filename: string; source: "seed" | "upload" | "reimport"; uploadedBy: string },
): Promise<ImportSummary> {
  const db = getDb();

  const [existing, techs] = await Promise.all([
    db.select({ id: workOrders.id }).from(workOrders),
    db
      .select({ id: users.id, name: users.name })
      .from(users)
      .where(and(eq(users.role, "technician"), eq(users.active, true))),
  ]);

  const result = processCsv(text, {
    existingIds: new Set(existing.map((r) => r.id)),
    technicians: new Map(techs.map((t) => [t.name.toLowerCase(), t.id])),
  });
  if (result.fileErrors.length) return { ...result, batchId: null };

  const batchId = await db.transaction(async (tx) => {
    const [batch] = await tx
      .insert(importBatches)
      .values({
        filename: opts.filename,
        source: opts.source,
        uploadedBy: opts.uploadedBy,
        totalRows: result.totalRows,
        acceptedCount: result.accepted.length,
        rejectedCount: result.rejected.length,
        warnings: result.warnings,
      })
      .returning({ id: importBatches.id });

    await insertImportedWorkOrders(tx, result.accepted, opts.uploadedBy);
    if (result.rejected.length) {
      await tx.insert(importRejections).values(
        result.rejected.map((r) => ({ batchId: batch.id, rowNumber: r.rowNumber, raw: r.raw, reasons: r.reasons })),
      );
    }
    return batch.id;
  });

  return { ...result, batchId };
}

export async function loadSampleData(uploadedBy: string): Promise<ImportSummary> {
  await ensureDefaultUsers();
  const text = await readFile(path.join(process.cwd(), SAMPLE_CSV_FILENAME), "utf8");
  return importCsv(text, { filename: SAMPLE_CSV_FILENAME, source: "seed", uploadedBy });
}
