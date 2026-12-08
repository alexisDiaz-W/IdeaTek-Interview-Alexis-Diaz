import { Suspense } from "react";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { isDbConfigured } from "@/db";
import { getOpenRejection } from "@/lib/queries";
import { listTechnicians } from "@/lib/work-order-service";
import { FixRejectionForm } from "@/components/fix-rejection-form";
import { NotConfigured } from "@/components/page-states";

export default function FixRejectionPage({ params }: PageProps<"/import-rejections/[id]">) {
  return (
    <Suspense>
      <FixRejection params={params} />
    </Suspense>
  );
}

async function FixRejection({ params }: Pick<PageProps<"/import-rejections/[id]">, "params">) {
  await connection();
  if (!isDbConfigured()) return <NotConfigured />;
  const { id } = await params;
  if (!/^\d{1,9}$/.test(id)) notFound();

  const [rejection, technicians] = await Promise.all([getOpenRejection(Number(id)), listTechnicians()]);
  if (!rejection) notFound();

  return <FixRejectionForm rejection={rejection} technicians={technicians.filter((t) => t.active).map((t) => t.name)} />;
}
