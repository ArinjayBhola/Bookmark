import type { Metadata } from "next";
import Link from "next/link";
import { ArrowUpRight, Bookmark, Map, Send } from "lucide-react";
import { SectionHeader } from "@/components/ui/surface";

export const metadata: Metadata = { title: "Home | Terrain Vault" };

const apps = [
  {
    name: "Cold-track",
    href: "http://cold-track.arinjay.dev/workspace",
    host: "cold-track.arinjay.dev",
    description:
      "Pick up your outreach, track applications, and stay on top of follow-ups.",
    icon: Send,
    current: false,
  },
  {
    name: "Mountain",
    href: "/",
    host: "mountain.arinjay.dev",
    description:
      "Explore saved places, plan expeditions, and revisit your mountain discoveries.",
    icon: Map,
    current: true,
  },
  {
    name: "Vault",
    href: "https://vault.arinjay.dev/",
    host: "vault.arinjay.dev",
    description:
      "Find your saved links, videos, books, and articles in one place.",
    icon: Bookmark,
    current: false,
  },
];

export default function HomePage() {
  return (
    <div className="atlas-page max-w-5xl space-y-10">
      <SectionHeader
        title="Your workspace"
        description="A quiet starting point for your personal tools."
      />
      <nav aria-label="Personal apps" className="divide-y border-y">
        {apps.map((app) => (
          <Link
            key={app.name}
            href={app.href}
            prefetch={false}
            target={app.current ? undefined : "_blank"}
            rel={app.current ? undefined : "noopener noreferrer"}
            className="group grid items-start gap-4 py-7 sm:grid-cols-[48px_minmax(0,1fr)_auto]"
          >
            <span className="flex size-12 items-center justify-center rounded-[var(--radius-sm)] bg-[var(--accent-soft)] text-[var(--accent)]">
              <app.icon className="size-5" strokeWidth={1.5} />
            </span>
            <div>
              <h2 className="text-xl font-semibold tracking-tight group-hover:text-[var(--accent)]">
                {app.current ? "Terrain Vault" : app.name}
              </h2>
              <p className="mt-2 max-w-lg text-sm leading-6 text-[var(--muted)]">
                {app.description}
              </p>
              <p className="mt-3 break-all text-xs text-[var(--muted)]">
                {app.host}
              </p>
            </div>
            <span className="flex items-center gap-2 text-sm text-[var(--accent)]">
              {app.current ? "Explore places" : "Open tool"}
              <ArrowUpRight className="size-4" />
            </span>
          </Link>
        ))}
      </nav>
    </div>
  );
}
