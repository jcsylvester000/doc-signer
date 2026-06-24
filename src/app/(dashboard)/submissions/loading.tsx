import { Skeleton, CardSkeleton } from "@/components/ui/Skeleton";

export default function Loading() {
  return (
    <div className="mx-auto max-w-6xl px-8 py-8">
      <Skeleton className="mb-6 h-7 w-44" />
      <div className="mb-5 flex gap-3"><Skeleton className="h-10 flex-1" /><Skeleton className="h-10 w-64" /></div>
      <div className="grid gap-3">
        {Array.from({ length: 5 }).map((_, i) => <CardSkeleton key={i} />)}
      </div>
    </div>
  );
}
