import { SkeletonHeader } from "@/components/Skeleton";

export default function Loading() {
  return (
    <div className="mx-auto max-w-3xl">
      <SkeletonHeader />
      <div className="skeleton h-[560px] w-full" />
    </div>
  );
}
