import { stagger } from "@/lib/motion";

/**
 * Loading placeholders. Each one mirrors the shape of the real content so
 * that when the data lands, nothing jumps — the skeleton and the finished
 * page occupy the same space.
 */

export function SkeletonHeader() {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
      <div className="space-y-2">
        <div className="skeleton h-8 w-56" />
        <div className="skeleton h-4 w-72" />
      </div>
      <div className="skeleton h-9 w-28" />
    </div>
  );
}

export function SkeletonStats({ count = 5 }: { count?: number }) {
  return (
    <div className="mb-6 grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-5">
      {Array.from({ length: count }).map((_, index) => (
        <div
          key={index}
          className="card anim-fade-up stagger-fast space-y-2 p-4"
          style={stagger(index)}
        >
          <div className="skeleton h-3 w-20" />
          <div className="skeleton h-7 w-24" />
          <div className="skeleton h-3 w-16" />
        </div>
      ))}
    </div>
  );
}

export function SkeletonRows({ rows = 6 }: { rows?: number }) {
  return (
    <div className="card divide-row overflow-hidden">
      {Array.from({ length: rows }).map((_, index) => (
        <div
          key={index}
          className="anim-fade-up stagger-fast flex items-center gap-4 p-4"
          style={stagger(index)}
        >
          <div className="skeleton h-6 w-16 shrink-0 rounded-full" />
          <div className="skeleton h-4 w-24 shrink-0" />
          <div className="min-w-0 flex-1 space-y-2">
            <div className="skeleton h-4 w-3/4" />
            <div className="skeleton h-3 w-1/3" />
          </div>
          <div className="skeleton h-4 w-16 shrink-0" />
          <div className="skeleton h-7 w-24 shrink-0" />
        </div>
      ))}
    </div>
  );
}

export function SkeletonCards({ count = 6 }: { count?: number }) {
  return (
    <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
      {Array.from({ length: count }).map((_, index) => (
        <div
          key={index}
          className="card anim-fade-up stagger-fast space-y-4 p-4"
          style={stagger(index)}
        >
          <div className="flex items-center gap-3">
            <div className="skeleton h-10 w-10 rounded-full" />
            <div className="flex-1 space-y-2">
              <div className="skeleton h-4 w-32" />
              <div className="skeleton h-3 w-24" />
            </div>
          </div>
          <div className="skeleton h-10 w-full" />
          <div className="skeleton h-9 w-full" />
        </div>
      ))}
    </div>
  );
}
