import Link from "next/link";

export default function RootNotFound() {
  return (
    <main className="mx-auto flex min-h-screen max-w-md flex-col justify-center px-5 text-center">
      <h1 className="text-2xl font-bold tracking-tight">Page not found</h1>
      <p className="muted mt-2 text-sm">
        There is nothing at that address.
      </p>
      <Link href="/" className="btn btn-primary mx-auto mt-5">
        Go to the dashboard
      </Link>
    </main>
  );
}
