import { SkeletonHeader } from "@/components/Skeleton";

export default function Loading() {
  return (
    <div className="mx-auto max-w-3xl">
      <SkeletonHeader />
      <div className="space-y-4">
        <div className="skeleton h-20 w-full" />
        <div className="skeleton h-56 w-full" />
        <div className="skeleton h-28 w-full" />
        <div className="skeleton h-28 w-full" />
      </div>
    </div>
  );
}
