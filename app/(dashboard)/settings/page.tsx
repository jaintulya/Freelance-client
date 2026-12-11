import { redirect } from "next/navigation";
import { AlertCircle } from "lucide-react";
import { getSettingsPageDataAction } from "@/actions/settings";
import { SettingsView } from "@/components/settings/settings-view";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export const dynamic = "force-dynamic";

export default async function SettingsPage({
  searchParams,
}: {
  searchParams: Promise<{ tab?: string }>;
}) {
  const sp = await searchParams;
  if (sp.tab === "profile") {
    redirect("/profile");
  }

  const result = await getSettingsPageDataAction();

  if (!result.success) {
    if (result.error.toLowerCase().includes("unauthorized")) {
      redirect("/login?callbackUrl=/settings");
    }

    return (
      <Card className="border-destructive/40">
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-destructive">
            <AlertCircle className="h-5 w-5" />
            Unable to load settings
          </CardTitle>
        </CardHeader>
        <CardContent className="text-sm text-muted-foreground">
          {result.error}
        </CardContent>
      </Card>
    );
  }

  return (
    <SettingsView
      initialData={result.data}
      initialSection={sp.tab === "security" ? "security" : "appearance"}
    />
  );
}
