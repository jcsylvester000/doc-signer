import { Skeleton, CardSkeleton } from "@/components/ui/Skeleton";

export default function Loading() {
  return (
    <div className="mx-auto max-w-4xl px-8 py-8">
      <div className="mb-6 flex items-center justify-between">
        <div><Skeleton className="mb-2 h-7 w-56" /><Skeleton className="h-5 w-24" /></div>
        <Skeleton className="h-10 w-44" />
      </div>
      <div className="mb-6"><CardSkeleton lines={4} /></div>
      <CardSkeleton lines={3} />
    </div>
  );
}
