export default function Loading() {
  return (
    <div className="mx-auto max-w-3xl">
      <div className="mb-6 space-y-2">
        <div className="skeleton h-8 w-48" />
        <div className="skeleton h-4 w-80" />
      </div>
      <div className="card space-y-5 p-5">
        {Array.from({ length: 4 }).map((_, index) => (
          <div key={index} className="grid gap-4 sm:grid-cols-2">
            <div className="skeleton h-16" />
            <div className="skeleton h-16" />
          </div>
        ))}
        <div className="skeleton h-24 w-full" />
        <div className="skeleton h-10 w-40" />
      </div>
    </div>
  );
}
