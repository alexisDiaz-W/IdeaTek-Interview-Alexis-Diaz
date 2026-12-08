import { sql } from "drizzle-orm";
import {
  boolean,
  check,
  date,
  index,
  integer,
  jsonb,
  pgEnum,
  pgTable,
  serial,
  text,
  timestamp,
  uniqueIndex,
} from "drizzle-orm/pg-core";
import type { AuditField } from "@/lib/audit";
import { PRIORITIES, STATUSES } from "@/lib/work-order";

export const userRole = pgEnum("user_role", ["dispatcher", "technician", "admin"]);
export const priority = pgEnum("priority", PRIORITIES);
export const status = pgEnum("status", STATUSES);
export const importSource = pgEnum("import_source", ["seed", "upload", "reimport"]);
export const rejectionStatus = pgEnum("rejection_status", ["open", "resolved", "discarded"]);

// Users are never hard-deleted (only deactivated) so history keeps resolving names.
export const users = pgTable("users", {
  id: serial("id").primaryKey(),
  name: text("name").notNull().unique(),
  role: userRole("role").notNull(),
  active: boolean("active").notNull().default(true),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

const OPEN = sql`status NOT IN ('Completed', 'Cancelled')`;

export const workOrders = pgTable(
  "work_orders",
  {
    id: text("id").primaryKey(), // e.g. WO-1001
    customer: text("customer").notNull(),
    town: text("town").notNull(),
    issue: text("issue").notNull(),
    priority: priority("priority").notNull(),
    status: status("status").notNull().default("New"),
    // Denormalized pointer to the current technician; full history will live in work_order_assignments.
    assignedToUserId: integer("assigned_to_user_id").references(() => users.id),
    createdDate: date("created_date", { mode: "string" }).notNull(),
    dueDate: date("due_date", { mode: "string" }).notNull(),
    completedAt: timestamp("completed_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    // Past-due list/count: open orders ordered by due date. Partial, so closed orders don't bloat it.
    index("wo_open_due_idx").on(t.dueDate).where(OPEN),
    // Technician's own open / past-due orders.
    index("wo_open_tech_due_idx").on(t.assignedToUserId, t.dueDate).where(OPEN),
    index("wo_status_idx").on(t.status),
    // Business rule backstop: Completed requires a technician, whatever path writes the row.
    check("wo_completed_needs_technician", sql`${t.status} <> 'Completed' OR ${t.assignedToUserId} IS NOT NULL`),
  ],
);

// One row per assignment span. Reassigning closes the open row and opens a new one, so the full
// history survives. work_orders.assigned_to_user_id always mirrors the open row.
export const workOrderAssignments = pgTable(
  "work_order_assignments",
  {
    id: serial("id").primaryKey(),
    workOrderId: text("work_order_id")
      .notNull()
      .references(() => workOrders.id),
    technicianUserId: integer("technician_user_id")
      .notNull()
      .references(() => users.id),
    assignedAt: timestamp("assigned_at", { withTimezone: true }).notNull().defaultNow(),
    unassignedAt: timestamp("unassigned_at", { withTimezone: true }),
    assignedBy: text("assigned_by").notNull(),
  },
  (t) => [
    // At most one current technician per work order, enforced by the database.
    uniqueIndex("woa_one_open_per_order_idx").on(t.workOrderId).where(sql`unassigned_at IS NULL`),
    index("woa_order_assigned_idx").on(t.workOrderId, t.assignedAt.desc()),
    index("woa_tech_assigned_idx").on(t.technicianUserId, t.assignedAt),
  ],
);

// One row per changed field, written in the same transaction as the change. Values are stored as
// the text shown to the user (technician by name), so old entries don't change meaning later.
export const workOrderAuditLog = pgTable(
  "work_order_audit_log",
  {
    id: serial("id").primaryKey(),
    workOrderId: text("work_order_id")
      .notNull()
      .references(() => workOrders.id),
    field: text("field").$type<AuditField>().notNull(),
    oldValue: text("old_value"),
    newValue: text("new_value"),
    changedBy: text("changed_by").notNull(),
    changedAt: timestamp("changed_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("woal_order_changed_idx").on(t.workOrderId, t.changedAt.desc())],
);

export const importBatches = pgTable("import_batches", {
  id: serial("id").primaryKey(),
  filename: text("filename").notNull(),
  source: importSource("source").notNull(),
  uploadedBy: text("uploaded_by").notNull(),
  uploadedAt: timestamp("uploaded_at", { withTimezone: true }).notNull().defaultNow(),
  totalRows: integer("total_rows").notNull().default(0),
  acceptedCount: integer("accepted_count").notNull().default(0),
  rejectedCount: integer("rejected_count").notNull().default(0),
  // Non-fatal normalizations applied to accepted rows, e.g. "Row 3: priority 'medium' → 'Medium'".
  warnings: jsonb("warnings").$type<string[]>().notNull().default([]),
});

// Rows that failed import, kept verbatim so they can be fixed and re-imported later.
export const importRejections = pgTable(
  "import_rejections",
  {
    id: serial("id").primaryKey(),
    batchId: integer("batch_id")
      .notNull()
      .references(() => importBatches.id),
    rowNumber: integer("row_number").notNull(),
    raw: jsonb("raw").$type<Record<string, string>>().notNull(),
    reasons: jsonb("reasons").$type<string[]>().notNull(),
    status: rejectionStatus("status").notNull().default("open"),
    resolvedWorkOrderId: text("resolved_work_order_id").references(() => workOrders.id),
    resolvedAt: timestamp("resolved_at", { withTimezone: true }),
  },
  (t) => [index("import_rejections_status_batch_idx").on(t.status, t.batchId)],
);
