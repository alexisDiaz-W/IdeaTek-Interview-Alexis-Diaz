import { Suspense } from "react";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { isDbConfigured } from "@/db";
import { getAssignmentHistory, getAuditLog, getWorkOrder, listTechnicians } from "@/lib/work-order-service";
import { AuditLog } from "@/components/audit-log";
import { WorkOrderForm } from "@/components/work-order-form";
import { AssignmentHistory } from "@/components/assignment-history";
import { CreatedNotice } from "@/components/created-notice";
import { StatusPanel } from "@/components/status-panel";
import { WorkOrderHeader } from "@/components/work-order-header";
import { NotConfigured } from "@/components/page-states";

export default function WorkOrderPage({ params, searchParams }: PageProps<"/work-orders/[id]">) {
  return (
    <Suspense>
      <WorkOrder params={params} searchParams={searchParams} />
    </Suspense>
  );
}

async function WorkOrder({ params, searchParams }: PageProps<"/work-orders/[id]">) {
  await connection();
  if (!isDbConfigured()) return <NotConfigured />;
  const { id } = await params;
  const { created } = await searchParams;
  const workOrderId = decodeURIComponent(id).toUpperCase();

  const [workOrder, technicians, history, auditLog] = await Promise.all([
    getWorkOrder(workOrderId),
    listTechnicians(),
    getAssignmentHistory(workOrderId),
    getAuditLog(workOrderId),
  ]);
  if (!workOrder) notFound();

  return (
    <>
      {created === "1" && <CreatedNotice id={workOrder.id} />}
      <WorkOrderHeader id={workOrder.id} customer={workOrder.customer} town={workOrder.town} />
      <StatusPanel
        workOrderId={workOrder.id}
        status={workOrder.status}
        hasTechnician={workOrder.assignedToUserId != null}
      />
      <WorkOrderForm mode="edit" technicians={technicians} workOrder={workOrder} />
      <AssignmentHistory spans={history} />
      <AuditLog entries={auditLog} />
    </>
  );
}
