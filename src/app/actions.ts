"use server";

import { revalidatePath } from "next/cache";
import { loadSampleData } from "@/lib/import-service";

export interface LoadSampleState {
  error?: string;
  message?: string;
}

// No auth yet (role switcher comes in a later iteration); the loader is idempotent because
// existing ids are rejected, so a second run only records a batch of duplicates.
export async function loadSampleDataAction(): Promise<LoadSampleState> {
  try {
    const result = await loadSampleData("system");
    revalidatePath("/");
    if (result.fileErrors.length) return { error: result.fileErrors.join("; ") };
    return { message: `Imported ${result.accepted.length} work orders, rejected ${result.rejected.length} rows.` };
  } catch (e) {
    console.error(e);
    return { error: e instanceof Error ? e.message : "Import failed" };
  }
}
