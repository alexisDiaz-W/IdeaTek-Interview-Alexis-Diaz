import { asc, desc, eq } from "drizzle-orm";
import { getDb } from "@/db";
import { importBatches, importRejections, users, workOrders } from "@/db/schema";
import { isPastDue, todayLocal, type Priority, type Status } from "./work-order";

export interface WorkOrderRow {
  id: string;
  customer: string;
  town: string;
  issue: string;
  priority: Priority;
  status: Status;
  assignedTo: string | null;
  createdDate: string;
  dueDate: string;
  pastDue: boolean;
  /** Central-time date the order was completed; null when never completed or unknown. */
  completedDate: string | null;
}

export async function listWorkOrders(): Promise<WorkOrderRow[]> {
  const rows = await getDb()
    .select({
      id: workOrders.id,
      customer: workOrders.customer,
      town: workOrders.town,
      issue: workOrders.issue,
      priority: workOrders.priority,
      status: workOrders.status,
      assignedTo: users.name,
      createdDate: workOrders.createdDate,
      dueDate: workOrders.dueDate,
      completedAt: workOrders.completedAt,
    })
    .from(workOrders)
    .leftJoin(users, eq(workOrders.assignedToUserId, users.id))
    .orderBy(asc(workOrders.dueDate), asc(workOrders.id));

  const today = todayLocal();
  return rows.map(({ completedAt, ...r }) => ({
    ...r,
    pastDue: isPastDue(r.dueDate, r.status, today),
    completedDate: completedAt && todayLocal(completedAt),
  }));
}

export interface LatestImport {
  id: number;
  filename: string;
  uploadedAt: string;
  totalRows: number;
  acceptedCount: number;
  rejectedCount: number;
  warnings: string[];
  rejections: { id: number; rowNumber: number; raw: Record<string, string>; reasons: string[] }[];
}

export async function getLatestImport(): Promise<LatestImport | null> {
  const db = getDb();
  const [batch] = await db.select().from(importBatches).orderBy(desc(importBatches.id)).limit(1);
  if (!batch) return null;
  const rejections = await db
    .select({
      id: importRejections.id,
      rowNumber: importRejections.rowNumber,
      raw: importRejections.raw,
      reasons: importRejections.reasons,
    })
    .from(importRejections)
    .where(eq(importRejections.batchId, batch.id))
    .orderBy(asc(importRejections.rowNumber));
  return {
    id: batch.id,
    filename: batch.filename,
    uploadedAt: batch.uploadedAt.toISOString(),
    totalRows: batch.totalRows,
    acceptedCount: batch.acceptedCount,
    rejectedCount: batch.rejectedCount,
    warnings: batch.warnings,
    rejections,
  };
}
