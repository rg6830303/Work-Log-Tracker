import { SkeletonHeader, SkeletonStats, SkeletonRows } from "@/components/Skeleton";

export default function Loading() {
  return (
    <>
      <SkeletonHeader />
      <div className="mb-5 flex flex-wrap gap-2">
        {Array.from({ length: 6 }).map((_, index) => (
          <div key={index} className="skeleton h-8 w-24" />
        ))}
      </div>
      <SkeletonStats />
      <SkeletonRows rows={6} />
    </>
  );
}
