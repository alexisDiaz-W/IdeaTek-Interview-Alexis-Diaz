"use server";

import { revalidatePath } from "next/cache";
import { discardRejection, importFixedRow, type FixResult } from "@/lib/rejection-service";

// Placeholder until the role switcher lands; every write records who made it.
const ACTOR = "Dana Dispatcher";

const isId = (id: unknown): id is number => Number.isSafeInteger(id) && (id as number) > 0;

export async function importFixedRowAction(rejectionId: number, input: unknown): Promise<FixResult> {
  if (!isId(rejectionId)) return { ok: false, fieldErrors: {}, formError: "Unknown rejected row" };
  const result = await importFixedRow(rejectionId, input, ACTOR);
  if (result.ok) revalidatePath("/");
  return result;
}

export async function discardRejectionAction(rejectionId: number): Promise<{ error?: string }> {
  if (!isId(rejectionId)) return { error: "Unknown rejected row" };
  const result = await discardRejection(rejectionId);
  revalidatePath("/");
  return result;
}
