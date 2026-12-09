import * as React from "react";
import { AlertCircle } from "lucide-react";
import { listClients } from "@/actions/client";
import { ClientsView } from "@/components/clients/clients-view";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export default async function ClientsPage({
  searchParams,
}: {
  searchParams: Promise<{ search?: string; balance?: string }>;
}) {
  const sp = await searchParams;
  const search = sp.search?.trim() ?? "";
  const balance = sp.balance?.trim() ?? "all";

  const result = await listClients({ search, balance });

  if (!result.success) {
    return (
      <Card className="border-destructive/40">
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-destructive">
            <AlertCircle className="h-5 w-5" />
            Unable to load clients
          </CardTitle>
        </CardHeader>
        <CardContent className="text-sm text-muted-foreground">
          {result.error}
        </CardContent>
      </Card>
    );
  }

  return (
    <ClientsView
      clients={result.data}
      initialSearch={search}
      initialBalance={balance}
    />
  );
}
