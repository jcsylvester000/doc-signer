import { Skeleton, CardSkeleton } from "@/components/ui/Skeleton";

export default function Loading() {
  return (
    <div className="mx-auto max-w-2xl px-8 py-8">
      <Skeleton className="mb-6 h-7 w-32" />
      <div className="space-y-5"><CardSkeleton lines={3} /><CardSkeleton lines={2} /><CardSkeleton lines={2} /></div>
    </div>
  );
}
