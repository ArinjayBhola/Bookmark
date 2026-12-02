"use client";
import Link from "next/link";
import { Button } from "@/components/ui/button";
export default function ErrorPage({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <div className="atlas-page flex min-h-[60vh] flex-col items-start justify-center gap-5">
      <p className="text-sm text-[var(--muted)]">Something went wrong</p>
      <h1 className="text-3xl font-semibold tracking-tight">
        We couldn’t open this page.
      </h1>
      <p className="max-w-md text-[var(--muted)]">
        The archive may be temporarily unavailable. Retry the page or return to
        Explore.
      </p>
      <div className="flex gap-3">
        <Button onClick={reset}>Try again</Button>
        <Button asChild variant="outline">
          <Link href="/">Explore</Link>
        </Button>
      </div>
    </div>
  );
}
