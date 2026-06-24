import Link from "next/link";

export default function NotFound() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-slate-50 px-4 text-center">
      <div>
        <h1 className="text-3xl font-bold text-slate-900">Not found</h1>
        <p className="mt-2 text-muted">This link is invalid or has expired.</p>
        <Link href="/" className="mt-4 inline-block text-primary hover:underline">Go home</Link>
      </div>
    </div>
  );
}
