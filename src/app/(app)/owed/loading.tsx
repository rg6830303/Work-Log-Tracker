import { SkeletonHeader, SkeletonStats, SkeletonRows } from "@/components/Skeleton";

export default function Loading() {
  return (
    <>
      <SkeletonHeader />
      <SkeletonStats count={4} />
      <div className="space-y-6">
        {Array.from({ length: 2 }).map((_, index) => (
          <div key={index} className="card overflow-hidden">
            <div className="flex items-center justify-between gap-4 border-b p-5"
                 style={{ borderColor: "rgb(var(--border))" }}>
              <div className="space-y-2">
                <div className="skeleton h-6 w-48" />
                <div className="skeleton h-3 w-64" />
              </div>
              <div className="skeleton h-9 w-28" />
            </div>
            <div className="p-4">
              <SkeletonRows rows={3} />
            </div>
          </div>
        ))}
      </div>
    </>
  );
}
