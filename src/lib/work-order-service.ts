import { and, asc, desc, eq, isNull, sql } from "drizzle-orm";
import { getDb } from "@/db";
import { users, workOrderAssignments, workOrders } from "@/db/schema";
import { transitionError } from "./status";
import { toFieldErrors, workOrderInputSchema, type FieldErrors, type SaveResult } from "./validation";
import type { Priority, Status } from "./work-order";

type Db = ReturnType<typeof getDb>;
type Tx = Parameters<Parameters<Db["transaction"]>[0]>[0];

export interface WorkOrderDetail {
  id: string;
  customer: string;
  town: string;
  issue: string;
  priority: Priority;
  status: Status;
  assignedToUserId: number | null;
  createdDate: string;
  dueDate: string;
  completedAt: string | null;
  updatedAt: string;
}

export interface TechnicianOption {
  id: number;
  name: string;
  active: boolean;
}

export interface AssignmentSpan {
  id: number;
  technician: string;
  assignedAt: string;
  unassignedAt: string | null;
  assignedBy: string;
}

class SaveError extends Error {
  constructor(
    public fieldErrors: FieldErrors,
    public formError?: string,
  ) {
    super(formError ?? "Validation failed");
  }
}

export async function getWorkOrder(id: string): Promise<WorkOrderDetail | null> {
  const [row] = await getDb().select().from(workOrders).where(eq(workOrders.id, id));
  if (!row) return null;
  return {
    id: row.id,
    customer: row.customer,
    town: row.town,
    issue: row.issue,
    priority: row.priority,
    status: row.status,
    assignedToUserId: row.assignedToUserId,
    createdDate: row.createdDate,
    dueDate: row.dueDate,
    completedAt: row.completedAt?.toISOString() ?? null,
    updatedAt: row.updatedAt.toISOString(),
  };
}

/** All technicians (inactive included, so a current inactive assignee can still be displayed). */
export async function listTechnicians(): Promise<TechnicianOption[]> {
  return getDb()
    .select({ id: users.id, name: users.name, active: users.active })
    .from(users)
    .where(eq(users.role, "technician"))
    .orderBy(asc(users.name));
}

export async function getAssignmentHistory(workOrderId: string): Promise<AssignmentSpan[]> {
  const rows = await getDb()
    .select({
      id: workOrderAssignments.id,
      technician: users.name,
      assignedAt: workOrderAssignments.assignedAt,
      unassignedAt: workOrderAssignments.unassignedAt,
      assignedBy: workOrderAssignments.assignedBy,
    })
    .from(workOrderAssignments)
    .innerJoin(users, eq(workOrderAssignments.technicianUserId, users.id))
    .where(eq(workOrderAssignments.workOrderId, workOrderId))
    .orderBy(desc(workOrderAssignments.assignedAt), desc(workOrderAssignments.id));
  return rows.map((r) => ({
    ...r,
    assignedAt: r.assignedAt.toISOString(),
    unassignedAt: r.unassignedAt?.toISOString() ?? null,
  }));
}

async function assertAssignableTechnician(tx: Tx, userId: number) {
  const [tech] = await tx
    .select({ id: users.id })
    .from(users)
    .where(and(eq(users.id, userId), eq(users.role, "technician"), eq(users.active, true)));
  if (!tech) throw new SaveError({ assignedToUserId: "Choose an active technician" });
}

async function nextWorkOrderId(tx: Tx): Promise<string> {
  const [{ max }] = await tx
    .select({ max: sql<number>`coalesce(max(substring(${workOrders.id} from 4)::int), 1000)` })
    .from(workOrders)
    .where(sql`${workOrders.id} ~ '^WO-[0-9]+$'`);
  return `WO-${Number(max) + 1}`;
}

function isUniqueViolation(e: unknown): boolean {
  const err = e as { code?: string; cause?: { code?: string } };
  return err?.code === "23505" || err?.cause?.code === "23505";
}

async function runSave(fn: () => Promise<string>): Promise<SaveResult> {
  try {
    return { ok: true, id: await fn() };
  } catch (e) {
    if (e instanceof SaveError) return { ok: false, fieldErrors: e.fieldErrors, formError: e.formError };
    throw e;
  }
}

export async function createWorkOrder(input: unknown, actor: string): Promise<SaveResult> {
  const parsed = workOrderInputSchema.safeParse(input);
  if (!parsed.success) return { ok: false, fieldErrors: toFieldErrors(parsed.error) };
  const data = parsed.data;
  if (data.status !== "New") {
    return { ok: false, fieldErrors: { status: "New work orders start in New status" } };
  }

  // Ids are allocated as max+1; retry if a concurrent create took the same id.
  for (let attempt = 0; ; attempt++) {
    try {
      return await runSave(() =>
        getDb().transaction(async (tx) => {
          if (data.assignedToUserId != null) await assertAssignableTechnician(tx, data.assignedToUserId);
          const id = await nextWorkOrderId(tx);
          await tx.insert(workOrders).values({ id, ...data });
          if (data.assignedToUserId != null) {
            await tx.insert(workOrderAssignments).values({
              workOrderId: id,
              technicianUserId: data.assignedToUserId,
              assignedBy: actor,
            });
          }
          return id;
        }),
      );
    } catch (e) {
      if (attempt < 2 && isUniqueViolation(e)) continue;
      throw e;
    }
  }
}

export async function updateWorkOrder(id: string, input: unknown, actor: string): Promise<SaveResult> {
  const parsed = workOrderInputSchema.safeParse(input);
  if (!parsed.success) return { ok: false, fieldErrors: toFieldErrors(parsed.error) };
  const data = parsed.data;

  return runSave(() =>
    getDb().transaction(async (tx) => {
      // Lock the row so concurrent edits can't interleave status/assignment changes.
      const [current] = await tx.select().from(workOrders).where(eq(workOrders.id, id)).for("update");
      if (!current) throw new SaveError({}, `Work order ${id} no longer exists`);

      const statusError = transitionError(current.status, data.status, data.assignedToUserId != null);
      if (statusError) throw new SaveError({ status: statusError });

      const reassigned = data.assignedToUserId !== current.assignedToUserId;
      if (reassigned && data.assignedToUserId != null) await assertAssignableTechnician(tx, data.assignedToUserId);

      const now = new Date();
      await tx
        .update(workOrders)
        .set({
          ...data,
          completedAt: data.status === "Completed" && current.status !== "Completed" ? now : current.completedAt,
          updatedAt: now,
        })
        .where(eq(workOrders.id, id));

      if (reassigned) {
        await tx
          .update(workOrderAssignments)
          .set({ unassignedAt: now })
          .where(and(eq(workOrderAssignments.workOrderId, id), isNull(workOrderAssignments.unassignedAt)));
        if (data.assignedToUserId != null) {
          await tx.insert(workOrderAssignments).values({
            workOrderId: id,
            technicianUserId: data.assignedToUserId,
            assignedBy: actor,
            assignedAt: now,
          });
        }
      }
      return id;
    }),
  );
}
