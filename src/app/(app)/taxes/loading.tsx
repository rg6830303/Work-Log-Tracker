import { SkeletonHeader, SkeletonRows, SkeletonStats } from "@/components/Skeleton";

export default function Loading() {
  return (
    <>
      <SkeletonHeader />
      <SkeletonStats count={4} />
      <SkeletonRows rows={5} />
    </>
  );
}
