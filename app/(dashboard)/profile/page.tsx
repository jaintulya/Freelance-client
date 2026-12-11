import { redirect } from "next/navigation";
import { AlertCircle } from "lucide-react";
import { getSettingsPageDataAction } from "@/actions/settings";
import { ProfileView } from "@/components/profile/profile-view";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export const dynamic = "force-dynamic";

export default async function ProfilePage() {
  const result = await getSettingsPageDataAction();

  if (!result.success) {
    if (result.error.toLowerCase().includes("unauthorized")) {
      redirect("/login?callbackUrl=/profile");
    }

    return (
      <Card className="border-destructive/40">
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-destructive">
            <AlertCircle className="h-5 w-5" />
            Unable to load profile
          </CardTitle>
        </CardHeader>
        <CardContent className="text-sm text-muted-foreground">
          {result.error}
        </CardContent>
      </Card>
    );
  }

  return <ProfileView initialData={result.data} />;
}
