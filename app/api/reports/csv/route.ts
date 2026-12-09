import { NextRequest, NextResponse } from "next/server";
import mongoose from "mongoose";
import { auth } from "@/lib/auth";
import { buildReportsCsv, getReportsData } from "@/lib/report-data";

export async function GET(request: NextRequest) {
  const session = await auth();
  const rawUserId = session?.user?.id;
  if (!rawUserId || !mongoose.Types.ObjectId.isValid(rawUserId)) {
    return NextResponse.json(
      { error: "Unauthorized. Please sign in again." },
      { status: 401 }
    );
  }

  try {
    const sp = request.nextUrl.searchParams;
    const clientId = sp.get("client")?.trim() ?? "all";
    const status = sp.get("status")?.trim() ?? "all";
    const from = sp.get("from")?.trim() ?? "";
    const to = sp.get("to")?.trim() ?? "";

    const data = await getReportsData(new mongoose.Types.ObjectId(rawUserId), {
      clientId,
      status,
      from,
      to,
    });

    const csv = buildReportsCsv(data.rows, data.totals);
    const stamp = new Date().toISOString().slice(0, 10);

    return new NextResponse(csv, {
      status: 200,
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="freelanceflow-report-${stamp}.csv"`,
        "Cache-Control": "no-store",
      },
    });
  } catch (err) {
    console.error("CSV report export error:", err);
    return NextResponse.json(
      { error: "Failed to generate CSV report." },
      { status: 500 }
    );
  }
}
