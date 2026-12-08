import { Suspense } from "react";
import { connection } from "next/server";
import { isDbConfigured } from "@/db";
import { listTechnicians } from "@/lib/work-order-service";
import { todayLocal } from "@/lib/work-order";
import { WorkOrderForm } from "@/components/work-order-form";
import { NotConfigured } from "@/components/page-states";

export default function NewWorkOrderPage() {
  return (
    <Suspense>
      <NewWorkOrder />
    </Suspense>
  );
}

async function NewWorkOrder() {
  await connection();
  if (!isDbConfigured()) return <NotConfigured />;
  const technicians = await listTechnicians();
  return <WorkOrderForm mode="create" technicians={technicians} today={todayLocal()} />;
}
