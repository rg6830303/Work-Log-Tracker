import { SkeletonHeader, SkeletonCards } from "@/components/Skeleton";

export default function Loading() {
  return (
    <>
      <SkeletonHeader />
      <div className="mb-5 flex flex-wrap gap-2">
        {Array.from({ length: 4 }).map((_, index) => (
          <div key={index} className="skeleton h-8 w-28" />
        ))}
      </div>
      <SkeletonCards />
    </>
  );
}
