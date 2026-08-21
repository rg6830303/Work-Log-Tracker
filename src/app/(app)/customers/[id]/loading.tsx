import { SkeletonHeader, SkeletonStats, SkeletonRows } from "@/components/Skeleton";

/**
 * A detail page needs its own skeleton — without this it would inherit the
 * customer *list* skeleton, and the layout would jump when the real page
 * arrived.
 */
export default function Loading() {
  return (
    <>
      <SkeletonHeader />
      <SkeletonStats />
      <div className="card mb-6 flex gap-8 p-4">
        <div className="skeleton h-10 w-32" />
        <div className="skeleton h-10 w-40" />
        <div className="skeleton h-10 flex-1" />
      </div>
      <div className="mb-3 skeleton h-6 w-40" />
      <SkeletonRows rows={4} />
    </>
  );
}
