import { SkeletonHeader, SkeletonStats, SkeletonRows } from "@/components/Skeleton";

export default function Loading() {
  return (
    <>
      <SkeletonHeader />
      <div className="card mb-5 space-y-3 p-4">
        <div className="skeleton h-9 w-full" />
        <div className="grid grid-cols-2 gap-2 lg:grid-cols-6">
          {Array.from({ length: 6 }).map((_, index) => (
            <div key={index} className="skeleton h-9" />
          ))}
        </div>
      </div>
      <SkeletonStats />
      <SkeletonRows rows={8} />
    </>
  );
}
