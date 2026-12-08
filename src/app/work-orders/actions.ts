"use server";

import { revalidatePath } from "next/cache";
import { changeStatus, createWorkOrder, updateWorkOrder } from "@/lib/work-order-service";
import type { SaveResult } from "@/lib/validation";

// Placeholder until the role switcher lands; every write records who made it.
const ACTOR = "Dana Dispatcher";

export async function createWorkOrderAction(input: unknown): Promise<SaveResult> {
  const result = await createWorkOrder(input, ACTOR);
  if (result.ok) revalidatePath("/");
  return result;
}

export async function updateWorkOrderAction(id: string, input: unknown): Promise<SaveResult> {
  if (typeof id !== "string" || !id) return { ok: false, fieldErrors: {}, formError: "Missing work order id" };
  const result = await updateWorkOrder(id, input, ACTOR);
  if (result.ok) {
    revalidatePath("/");
    revalidatePath(`/work-orders/${id}`);
  }
  return result;
}

export async function changeStatusAction(id: string, to: string): Promise<SaveResult> {
  if (typeof id !== "string" || !id) return { ok: false, fieldErrors: {}, formError: "Missing work order id" };
  const result = await changeStatus(id, to, ACTOR);
  if (result.ok) {
    revalidatePath("/");
    revalidatePath(`/work-orders/${id}`);
  }
  return result;
}
