import * as React from "react";
import { redirect } from "next/navigation";
import mongoose from "mongoose";
import { auth } from "@/lib/auth";
import { getReportsData } from "@/lib/report-data";
import { ReportsView } from "@/components/reports/reports-view";

export default async function ReportsPage({
  searchParams,
}: {
  searchParams: Promise<{
    client?: string;
    status?: string;
    from?: string;
    to?: string;
  }>;
}) {
  const session = await auth();
  const rawUserId = session?.user?.id;
  if (!rawUserId || !mongoose.Types.ObjectId.isValid(rawUserId)) {
    redirect("/login");
  }

  const sp = await searchParams;
  const clientId = sp.client?.trim() ?? "all";
  const status = sp.status?.trim() ?? "all";
  const from = sp.from?.trim() ?? "";
  const to = sp.to?.trim() ?? "";

  const data = await getReportsData(new mongoose.Types.ObjectId(rawUserId), {
    clientId,
    status,
    from,
    to,
  });

  return (
    <ReportsView
      data={data}
      initialFilters={{ clientId, status, from, to }}
    />
  );
}
