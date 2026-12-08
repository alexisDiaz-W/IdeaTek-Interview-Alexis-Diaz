import { z } from "zod";
import { parseDate, PRIORITIES, STATUSES } from "./work-order";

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
 * Work order form input, shared by the client form (instant feedback) and the server actions
 * (authoritative). DB-dependent rules (technician exists, status transition) are checked on the server.
 */
export const workOrderInputSchema = z
  .object({
    customer: requiredText("Customer", 120),
    town: requiredText("Town", 80),
    issue: requiredText("Issue", 500),
    priority: z.enum(PRIORITIES, { error: "Choose a priority" }),
    status: z.enum(STATUSES, { error: "Choose a status" }),
    assignedToUserId: z.number().int().positive().nullable(),
    createdDate: dateField("Created date"),
    dueDate: dateField("Due date"),
  })
  .superRefine((v, ctx) => {
    if (v.createdDate && v.dueDate && v.dueDate < v.createdDate) {
      ctx.addIssue({ code: "custom", path: ["dueDate"], message: "Due date can't be before the created date" });
    }
    if (v.status === "Completed" && v.assignedToUserId == null) {
      ctx.addIssue({
        code: "custom",
        path: ["assignedToUserId"],
        message: "A technician must be assigned before the work order is Completed",
      });
    }
  });

export type WorkOrderInput = z.infer<typeof workOrderInputSchema>;
export type WorkOrderField = keyof WorkOrderInput;
export type FieldErrors = Partial<Record<WorkOrderField, string>>;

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
