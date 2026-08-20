import Link from "next/link";

export default function NotFound() {
  return (
    <div className="card mx-auto max-w-md p-8 text-center">
      <h1 className="text-xl font-bold tracking-tight">Not found</h1>
      <p className="muted mt-2 text-sm">
        That job or customer is not in your log — it may have been deleted.
      </p>
      <div className="mt-5 flex justify-center gap-2">
        <Link href="/jobs" className="btn btn-primary">
          All jobs
        </Link>
        <Link href="/" className="btn">
          Dashboard
        </Link>
      </div>
    </div>
  );
}
