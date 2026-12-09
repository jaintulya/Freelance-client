import { Skeleton } from "@/components/ui/skeleton";

export default function ProjectWorkspaceLoading() {
  return (
    <div className="space-y-7">
      <div className="flex items-center justify-between">
        <Skeleton className="h-5 w-32" />
        <div className="flex gap-2">
          <Skeleton className="h-10 w-36" />
          <Skeleton className="h-11 w-28" />
          <Skeleton className="h-11 w-24" />
        </div>
      </div>

      <div className="space-y-3">
        <Skeleton className="h-6 w-56" />
        <Skeleton className="h-10 w-full max-w-2xl" />
      </div>

      <div className="grid gap-4 border-y border-border py-5 sm:grid-cols-2 lg:grid-cols-4">
        {[0, 1, 2, 3].map((i) => (
          <Skeleton key={i} className="h-20 w-full" />
        ))}
      </div>

      <Skeleton className="h-10 w-96" />
      <div className="grid gap-6 lg:grid-cols-3">
        <Skeleton className="h-64 w-full lg:col-span-2" />
        <Skeleton className="h-44 w-full" />
      </div>
    </div>
  );
}
