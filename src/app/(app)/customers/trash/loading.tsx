import { SkeletonCards, SkeletonHeader } from "@/components/Skeleton";

export default function Loading() {
  return (
    <>
      <SkeletonHeader />
      <SkeletonCards count={4} />
    </>
  );
}
