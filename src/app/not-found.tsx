import Link from "next/link";
import { Button } from "@/components/ui/button";
export default function NotFound() {
  return (
    <div className="atlas-page flex min-h-[60vh] flex-col items-start justify-center gap-5">
      <p className="text-sm text-[var(--muted)]">Page not found</p>
      <h1 className="text-3xl font-semibold tracking-tight">
        This place isn’t in the atlas.
      </h1>
      <p className="max-w-md text-[var(--muted)]">
        The link may be out of date, or the discovery may have been removed.
        Find your saved places in the archive.
      </p>
      <Button asChild>
        <Link href="/tracking">Open archive</Link>
      </Button>
    </div>
  );
}
