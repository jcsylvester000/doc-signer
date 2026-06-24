import { Skeleton, CardSkeleton, PageHeaderSkeleton } from "@/components/ui/Skeleton";

export default function Loading() {
  return (
    <div className="mx-auto max-w-6xl px-8 py-8">
      <PageHeaderSkeleton />
      <div className="mb-6 grid grid-cols-2 gap-4 lg:grid-cols-4">
        {Array.from({ length: 4 }).map((_, i) => (
          <div key={i} className="rounded-xl border border-border bg-card p-5 shadow-sm">
            <Skeleton className="h-6 w-6 rounded" />
            <Skeleton className="mt-3 h-7 w-12" />
            <Skeleton className="mt-2 h-3 w-20" />
          </div>
        ))}
      </div>
      <div className="mb-6 grid gap-4 lg:grid-cols-3">
        <div className="rounded-xl border border-border bg-card p-6 shadow-sm lg:col-span-2">
          <Skeleton className="mb-4 h-5 w-48" /><Skeleton className="h-32 w-full" />
        </div>
        <div className="rounded-xl border border-border bg-card p-6 shadow-sm">
          <Skeleton className="mb-4 h-5 w-20" /><Skeleton className="h-32 w-full rounded-full" />
        </div>
      </div>
      <div className="grid gap-4 lg:grid-cols-2">
        <CardSkeleton lines={4} /><CardSkeleton lines={4} />
      </div>
    </div>
  );
}
