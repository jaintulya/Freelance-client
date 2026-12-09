import { Skeleton } from "@/components/ui/skeleton";

export default function DashboardLoading() {
  return (
    <div className="space-y-7">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="space-y-2">
          <Skeleton className="h-3.5 w-48" />
          <Skeleton className="h-11 w-[520px] max-w-full" />
        </div>
        <div className="flex gap-2.5">
          <Skeleton className="h-11 w-36" />
          <Skeleton className="h-11 w-32" />
        </div>
      </div>

      <Skeleton className="h-28 w-full" />

      <div className="grid gap-5 lg:grid-cols-12">
        <Skeleton className="h-[310px] w-full lg:col-span-7 xl:col-span-8" />
        <Skeleton className="h-[310px] w-full lg:col-span-5 xl:col-span-4" />
      </div>

      <div className="grid gap-5 lg:grid-cols-12">
        <Skeleton className="h-[290px] w-full lg:col-span-7 xl:col-span-8" />
        <Skeleton className="h-[290px] w-full lg:col-span-5 xl:col-span-4" />
      </div>
    </div>
  );
}
