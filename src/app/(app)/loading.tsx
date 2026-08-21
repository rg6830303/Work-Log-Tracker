import { SkeletonHeader, SkeletonStats, SkeletonRows } from "@/components/Skeleton";

export default function Loading() {
  return (
    <>
      <SkeletonHeader />
      <SkeletonStats />
      <SkeletonRows rows={5} />
    </>
  );
}
