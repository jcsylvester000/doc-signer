import { Skeleton, CardSkeleton } from "@/components/ui/Skeleton";

export default function Loading() {
  return (
    <div className="mx-auto max-w-3xl px-8 py-8">
      <Skeleton className="mb-6 h-7 w-44" />
      <div className="space-y-2">{Array.from({ length: 5 }).map((_, i) => <CardSkeleton key={i} lines={1} />)}</div>
    </div>
  );
}
