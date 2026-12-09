import { Skeleton } from "@/components/ui/skeleton";

export default function RegisterLoading() {
  return (
    <div className="space-y-4 rounded-md border border-border bg-card p-6">
      <Skeleton className="h-3.5 w-32" />
      <Skeleton className="h-8 w-52" />
      <Skeleton className="h-4 w-64" />
      <div className="space-y-3 pt-4">
        <Skeleton className="h-10 w-full" />
        <Skeleton className="h-10 w-full" />
        <Skeleton className="h-10 w-full" />
        <Skeleton className="h-11 w-full" />
      </div>
    </div>
  );
}
