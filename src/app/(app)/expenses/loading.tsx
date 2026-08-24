import { SkeletonHeader, SkeletonRows, SkeletonStats } from "@/components/Skeleton";

export default function Loading() {
  return (
    <>
      <SkeletonHeader />
      <div className="skeleton mb-5 h-28 w-full" />
      <SkeletonStats count={4} />
      <SkeletonRows rows={6} />
    </>
  );
}
