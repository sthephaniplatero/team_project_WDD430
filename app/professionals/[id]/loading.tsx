import { Skeleton } from "@/components/ui/Skeleton";

export default function Loading() {
  return (
    <div className="mx-auto max-w-5xl px-4 py-10 sm:px-6 sm:py-14" role="status" aria-label="Loading professional profile">
      <Skeleton className="h-72 rounded-2xl" />
      <Skeleton className="mt-10 h-8 w-40" />
      <div className="mt-5 grid gap-4 sm:grid-cols-2">
        {Array.from({ length: 4 }, (_, index) => (
          <Skeleton key={index} className="h-36 rounded-xl" />
        ))}
      </div>
    </div>
  );
}
