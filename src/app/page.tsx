import { Suspense } from "react";
import { connection } from "next/server";
import { isDbConfigured } from "@/db";
import { getLatestImport, listOpenRejections, listWorkOrders } from "@/lib/queries";
import { WorkOrdersView } from "@/components/work-orders-view";
import { NotConfigured, LoadingTable } from "@/components/page-states";

export default function Page() {
  return (
    <Suspense fallback={<LoadingTable />}>
      <WorkOrders />
    </Suspense>
  );
}

async function WorkOrders() {
  await connection(); // always read live data at request time
  if (!isDbConfigured()) return <NotConfigured />;
  const [workOrders, latestImport, rejections] = await Promise.all([
    listWorkOrders(),
    getLatestImport(),
    listOpenRejections(),
  ]);
  return <WorkOrdersView workOrders={workOrders} latestImport={latestImport} rejections={rejections} />;
}
