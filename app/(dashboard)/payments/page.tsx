import * as React from "react";
import { AlertCircle } from "lucide-react";
import { listPaymentsPageData } from "@/actions/payment";
import { PaymentsPageView } from "@/components/payments/payments-page-view";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export default async function PaymentsPage({
  searchParams,
}: {
  searchParams: Promise<{
    search?: string;
    client?: string;
    status?: string;
    balance?: string;
    type?: string;
    from?: string;
    to?: string;
  }>;
}) {
  const sp = await searchParams;
  const search = sp.search?.trim() ?? "";
  const clientId = sp.client?.trim() ?? "all";
  const status = sp.status?.trim() ?? "all";
  const balance = sp.balance?.trim() ?? "all";
  const type = sp.type?.trim() ?? "all";
  const from = sp.from?.trim() ?? "";
  const to = sp.to?.trim() ?? "";

  const result = await listPaymentsPageData({
    search,
    clientId,
    status,
    balance,
    type,
    from,
    to,
  });

  if (!result.success) {
    return (
      <Card className="border-destructive/40">
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-destructive">
            <AlertCircle className="h-5 w-5" />
            Unable to load payments ledger
          </CardTitle>
        </CardHeader>
        <CardContent className="text-sm text-muted-foreground">
          {result.error}
        </CardContent>
      </Card>
    );
  }

  return (
    <PaymentsPageView
      data={result.data}
      initialFilters={{
        search,
        clientId,
        status,
        balance,
        type,
        from,
        to,
      }}
    />
  );
}
