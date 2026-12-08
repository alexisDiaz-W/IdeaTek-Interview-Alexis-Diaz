import { z } from "zod";
import { parseDate, PRIORITIES, type Status } from "./work-order";

const requiredText = (label: string, max: number) =>
  z
    .string()
    .trim()
    .min(1, `${label} is required`)
    .max(max, `${label} must be ${max} characters or fewer`);

const dateField = (label: string) =>
  z
    .string()
    .trim()
    .min(1, `${label} is required`)
    .refine((v) => parseDate(v) === v, `${label} must be a valid date (YYYY-MM-DD)`);

/**
 * Editable work order fields, shared by the client form (instant feedback) and the server
 * actions (authoritative). Status is not part of the form: it only changes through the
 * status flow (see status.ts / changeStatus). DB-dependent rules are checked on the server.
 */
export const workOrderInputSchema = z
  .object({
    customer: requiredText("Customer", 120),
    town: requiredText("Town", 80),
    issue: requiredText("Issue", 500),
    priority: z.enum(PRIORITIES, { error: "Choose a priority" }),
    assignedToUserId: z.number().int().positive().nullable(),
    createdDate: dateField("Created date"),
    dueDate: dateField("Due date"),
  })
  .superRefine((v, ctx) => {
    if (v.createdDate && v.dueDate && v.dueDate < v.createdDate) {
      ctx.addIssue({ code: "custom", path: ["dueDate"], message: "Due date can't be before the created date" });
    }
  });

export type WorkOrderInput = z.infer<typeof workOrderInputSchema>;
export type WorkOrderField = keyof WorkOrderInput | "status";
export type FieldErrors = Partial<Record<WorkOrderField, string>>;

export const COMPLETED_NEEDS_TECH = "A Completed work order must keep a technician assigned";

/**
 * Validates form input for a work order currently in `status` (New for a create).
 * A Completed order can't have its technician removed.
 */
export function validateWorkOrderInput(
  input: unknown,
  status: Status,
): { ok: true; data: WorkOrderInput } | { ok: false; fieldErrors: FieldErrors } {
  const parsed = workOrderInputSchema.safeParse(input);
  const fieldErrors = parsed.success ? {} : toFieldErrors(parsed.error);
  const tech = (input as { assignedToUserId?: unknown } | null)?.assignedToUserId;
  if (status === "Completed" && tech == null && !fieldErrors.assignedToUserId) {
    fieldErrors.assignedToUserId = COMPLETED_NEEDS_TECH;
  }
  if (!parsed.success || Object.keys(fieldErrors).length) return { ok: false, fieldErrors };
  return { ok: true, data: parsed.data };
}

/** First error message per field, in a shape the form can show next to each input. */
export function toFieldErrors(error: z.ZodError): FieldErrors {
  const out: FieldErrors = {};
  for (const issue of error.issues) {
    const field = issue.path[0] as WorkOrderField | undefined;
    if (field && !out[field]) out[field] = issue.message;
  }
  return out;
}

export type SaveResult = { ok: true; id: string } | { ok: false; fieldErrors: FieldErrors; formError?: string };
