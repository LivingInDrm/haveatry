import Link from "next/link";

export default function NotFound() {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center px-6 text-center">
      <p className="font-display text-[64px] leading-none text-clay-300">404</p>
      <h1 className="mt-3 font-display text-[24px]">Page not found</h1>
      <p className="mt-2 max-w-sm text-[15px] text-ink-500">
        The page you are looking for has moved or no longer exists.
      </p>
      <Link href="/" className="btn-primary mt-6">
        Back to store
      </Link>
    </div>
  );
}
