import { and, eq } from "drizzle-orm";
import { getDb } from "@/db";
import { importRejections, users, workOrders } from "@/db/schema";
import { toRawRow, validateRow, type CsvColumn } from "./csv-import";
import { insertImportedWorkOrders } from "./import-service";

export type FixResult =
  | { ok: true; id: string }
  | { ok: false; fieldErrors: Partial<Record<CsvColumn, string>>; formError?: string };

const GONE = "This row has already been imported or discarded.";

const failed = (formError: string): FixResult => ({ ok: false, fieldErrors: {}, formError });

/**
 * Imports a corrected rejected row, applying the same rules as the CSV import, and marks the
 * rejection resolved in the same transaction. The original values stay on the rejection.
 */
export async function importFixedRow(rejectionId: number, input: unknown, actor: string): Promise<FixResult> {
  const raw = toRawRow(input);
  const id = raw.id.trim().toUpperCase();
  try {
    return await getDb().transaction(async (tx): Promise<FixResult> => {
      // Lock the rejection so two people can't import the same row at once.
      const [rejection] = await tx
        .select({ status: importRejections.status })
        .from(importRejections)
        .where(eq(importRejections.id, rejectionId))
        .for("update");
      if (rejection?.status !== "open") return failed(GONE);

      const existing = await tx.select({ id: workOrders.id }).from(workOrders).where(eq(workOrders.id, id));
      const techs = await tx
        .select({ id: users.id, name: users.name })
        .from(users)
        .where(and(eq(users.role, "technician"), eq(users.active, true)));

      const { row, issues } = validateRow(raw, {
        existingIds: new Set(existing.map((r) => r.id)),
        technicians: new Map(techs.map((t) => [t.name.toLowerCase(), t.id])),
      });
      if (!row) {
        const fieldErrors: Partial<Record<CsvColumn, string>> = {};
        for (const issue of issues) fieldErrors[issue.field] ??= issue.message;
        return { ok: false, fieldErrors };
      }

      await insertImportedWorkOrders(tx, [row], actor);
      await tx
        .update(importRejections)
        .set({ status: "resolved", resolvedWorkOrderId: row.id, resolvedAt: new Date() })
        .where(eq(importRejections.id, rejectionId));
      return { ok: true, id: row.id };
    });
  } catch (e) {
    // Another save took the id between the check above and the insert.
    const err = e as { code?: string; cause?: { code?: string } };
    if ((err.code ?? err.cause?.code) === "23505") {
      return { ok: false, fieldErrors: { id: `Work order ${id} already exists` } };
    }
    throw e;
  }
}

/** Closes a rejected row without importing it (e.g. a true duplicate). The record is kept. */
export async function discardRejection(rejectionId: number): Promise<{ error?: string }> {
  const updated = await getDb()
    .update(importRejections)
    .set({ status: "discarded", resolvedAt: new Date() })
    .where(and(eq(importRejections.id, rejectionId), eq(importRejections.status, "open")))
    .returning({ id: importRejections.id });
  return updated.length ? {} : { error: GONE };
}
