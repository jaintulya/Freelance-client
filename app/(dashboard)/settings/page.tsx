import { redirect } from "next/navigation";
import { getSettingsPageDataAction } from "@/actions/settings";
import { SettingsView } from "@/components/settings/settings-view";

export const dynamic = "force-dynamic";

export default async function SettingsPage({
  searchParams,
}: {
  searchParams: Promise<{ tab?: string }>;
}) {
  const [res, sp] = await Promise.all([
    getSettingsPageDataAction(),
    searchParams,
  ]);

  if (!res.success) {
    redirect("/login?stale=1");
  }

  return (
    <SettingsView
      initialData={res.data}
      initialTab={sp.tab === "security" ? "security" : "profile"}
    />
  );
}
