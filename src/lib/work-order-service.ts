import { and, asc, desc, eq, inArray, isNull, sql } from "drizzle-orm";
import { getDb } from "@/db";
import { users, workOrderAssignments, workOrderAuditLog, workOrders } from "@/db/schema";
import { diffWorkOrder, type AuditChange } from "./audit";
import { transitionError } from "./status";
import { COMPLETED_NEEDS_TECH, validateWorkOrderInput, type FieldErrors, type SaveResult } from "./validation";
import { STATUSES, type Priority, type Status } from "./work-order";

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

export interface AuditEntry extends AuditChange {
  id: number;
  changedBy: string;
  changedAt: string;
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

/** Newest first. */
export async function getAuditLog(workOrderId: string): Promise<AuditEntry[]> {
  const rows = await getDb()
    .select()
    .from(workOrderAuditLog)
    .where(eq(workOrderAuditLog.workOrderId, workOrderId))
    .orderBy(desc(workOrderAuditLog.changedAt), desc(workOrderAuditLog.id));
  return rows.map(({ id, field, oldValue, newValue, changedBy, changedAt }) => ({
    id,
    field,
    oldValue,
    newValue,
    changedBy,
    changedAt: changedAt.toISOString(),
  }));
}

async function recordChanges(tx: Tx, workOrderId: string, changes: AuditChange[], actor: string, now: Date) {
  if (!changes.length) return;
  await tx
    .insert(workOrderAuditLog)
    .values(changes.map((c) => ({ ...c, workOrderId, changedBy: actor, changedAt: now })));
}

/** Looks up technician names by user id, for the audit log. */
async function technicianNames(tx: Tx, ids: (number | null)[]) {
  const wanted = ids.filter((id) => id != null);
  const rows = wanted.length
    ? await tx.select({ id: users.id, name: users.name }).from(users).where(inArray(users.id, wanted))
    : [];
  const names = new Map(rows.map((r) => [r.id, r.name]));
  return (id: number | null) => (id == null ? null : (names.get(id) ?? `User ${id}`));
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

function pgCode(e: unknown): string | undefined {
  const err = e as { code?: string; cause?: { code?: string } };
  return err?.code ?? err?.cause?.code;
}

const isUniqueViolation = (e: unknown) => pgCode(e) === "23505";
// Raised by the status-flow trigger and the completed-needs-technician CHECK constraint.
const isCheckViolation = (e: unknown) => pgCode(e) === "23514";

async function runSave(fn: () => Promise<string>, onCheckViolation: FieldErrors): Promise<SaveResult> {
  try {
    return { ok: true, id: await fn() };
  } catch (e) {
    if (e instanceof SaveError) return { ok: false, fieldErrors: e.fieldErrors, formError: e.formError };
    // The app checks every rule first, so reaching the DB guard means a concurrent change raced us.
    if (isCheckViolation(e)) {
      return { ok: false, fieldErrors: onCheckViolation, formError: "The work order changed while saving. Reload and try again." };
    }
    throw e;
  }
}

/** Creates a work order. New work orders always start in New; status changes go through changeStatus. */
export async function createWorkOrder(input: unknown, actor: string): Promise<SaveResult> {
  const v = validateWorkOrderInput(input, "New");
  if (!v.ok) return { ok: false, fieldErrors: v.fieldErrors };
  const data = v.data;

  // Ids are allocated as max+1; retry if a concurrent create took the same id.
  for (let attempt = 0; ; attempt++) {
    try {
      return await runSave(
        () =>
          getDb().transaction(async (tx) => {
            if (data.assignedToUserId != null) await assertAssignableTechnician(tx, data.assignedToUserId);
            const id = await nextWorkOrderId(tx);
            await tx.insert(workOrders).values({ id, ...data, status: "New" });
            if (data.assignedToUserId != null) {
              await tx.insert(workOrderAssignments).values({
                workOrderId: id,
                technicianUserId: data.assignedToUserId,
                assignedBy: actor,
              });
            }
            return id;
          }),
        {},
      );
    } catch (e) {
      if (attempt < 2 && isUniqueViolation(e)) continue;
      throw e;
    }
  }
}

/** Updates the editable fields (not status), logs what changed and records reassignments. */
export async function updateWorkOrder(id: string, input: unknown, actor: string): Promise<SaveResult> {
  return runSave(
    () =>
      getDb().transaction(async (tx) => {
        // Lock the row so a concurrent status change can't interleave with this edit.
        const [current] = await tx.select().from(workOrders).where(eq(workOrders.id, id)).for("update");
        if (!current) throw new SaveError({}, `Work order ${id} no longer exists`);

        const v = validateWorkOrderInput(input, current.status);
        if (!v.ok) throw new SaveError(v.fieldErrors);
        const data = v.data;

        const reassigned = data.assignedToUserId !== current.assignedToUserId;
        if (reassigned && data.assignedToUserId != null) await assertAssignableTechnician(tx, data.assignedToUserId);

        const now = new Date();
        await tx
          .update(workOrders)
          .set({ ...data, updatedAt: now })
          .where(eq(workOrders.id, id));
        if (reassigned) await recordReassignment(tx, id, data.assignedToUserId, actor, now);

        const nameOf = await technicianNames(tx, [current.assignedToUserId, data.assignedToUserId]);
        const changes = diffWorkOrder(
          { ...current, assignedTo: nameOf(current.assignedToUserId) },
          { ...data, assignedTo: nameOf(data.assignedToUserId) },
        );
        await recordChanges(tx, id, changes, actor, now);
        return id;
      }),
    { assignedToUserId: COMPLETED_NEEDS_TECH },
  );
}

/** Moves a work order along the status flow (see status.ts). */
export async function changeStatus(id: string, to: unknown, actor: string): Promise<SaveResult> {
  if (typeof to !== "string" || !(STATUSES as readonly string[]).includes(to)) {
    return { ok: false, fieldErrors: { status: "Unknown status" } };
  }
  const target = to as Status;

  return runSave(
    () =>
      getDb().transaction(async (tx) => {
        const [current] = await tx.select().from(workOrders).where(eq(workOrders.id, id)).for("update");
        if (!current) throw new SaveError({}, `Work order ${id} no longer exists`);

        const error = transitionError(current.status, target, current.assignedToUserId != null);
        if (error) throw new SaveError({ status: error }, error);

        const now = new Date();
        await tx
          .update(workOrders)
          .set({
            status: target,
            completedAt: target === "Completed" ? now : current.completedAt,
            updatedAt: now,
          })
          .where(eq(workOrders.id, id));
        await recordChanges(tx, id, [{ field: "status", oldValue: current.status, newValue: target }], actor, now);
        return id;
      }),
    { status: "That status change is no longer allowed" },
  );
}

async function recordReassignment(tx: Tx, workOrderId: string, techId: number | null, actor: string, now: Date) {
  await tx
    .update(workOrderAssignments)
    .set({ unassignedAt: now })
    .where(and(eq(workOrderAssignments.workOrderId, workOrderId), isNull(workOrderAssignments.unassignedAt)));
  if (techId != null) {
    await tx
      .insert(workOrderAssignments)
      .values({ workOrderId, technicianUserId: techId, assignedBy: actor, assignedAt: now });
  }
}
