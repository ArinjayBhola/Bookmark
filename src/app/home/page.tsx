import type { Metadata } from 'next';
import Link from 'next/link';
import { Bookmark, Map, Send } from 'lucide-react';
import { SectionHeader, Surface } from '@/components/ui/surface';

export const metadata: Metadata = { title: 'Home | Terrain Vault' };

const apps = [
  { name: 'Cold-track', href: 'http://cold-track.arinjay.dev/workspace', host: 'cold-track.arinjay.dev', description: 'Pick up your outreach, track applications, and stay on top of follow-ups.', icon: Send, current: false },
  { name: "Mountain", href: '/', host: 'mountain.arinjay.dev', description: 'Explore saved places, plan expeditions, and revisit your mountain discoveries.', icon: Map, current: true },
  { name: 'Vault', href: 'https://vault.arinjay.dev/', host: 'vault.arinjay.dev', description: 'Find your saved links, videos, books, and articles in one place.', icon: Bookmark, current: false },
];

export default function HomePage() {
  return (
    <div className="mx-auto max-w-7xl space-y-7 px-4 py-8 md:px-8 md:py-10">
      <SectionHeader eyebrow="Personal workspace" title="Home" description="Your everyday tools, one click away." />
      <nav aria-label="Personal apps" className="grid gap-5 lg:grid-cols-3">
        {apps.map((app) => (
          <Link key={app.name} href={app.href} prefetch={false} target={app.current ? undefined : '_blank'} rel={app.current ? undefined : 'noopener noreferrer'} className="group rounded-[var(--radius-lg)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ring)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--background)]">
            <Surface className="flex h-full flex-col p-6 transition group-hover:border-[var(--accent)] group-hover:shadow-[var(--shadow-soft)]">
              <div className="mb-7 flex items-center justify-between gap-3">
                <span className="flex size-12 items-center justify-center rounded-[var(--radius-md)] bg-[var(--accent-soft)] text-[var(--accent)]"><app.icon aria-hidden="true" className="size-6" /></span>
                {app.current && <span className="rounded-[var(--radius-sm)] bg-[var(--surface-muted)] px-3 py-1 text-sm text-[var(--muted)]">This app</span>}
              </div>
              <h2 className="text-xl font-semibold tracking-tight">{app.name}</h2>
              <p className="mt-2 flex-1 text-base leading-relaxed text-[var(--muted)]">{app.description}</p>
              <p className="mt-6 break-all text-sm text-[var(--muted)]">{app.host}</p>
              <span className="mt-5 border-t pt-4 text-sm font-semibold text-[var(--accent)]">Open {app.name}</span>
            </Surface>
          </Link>
        ))}
      </nav>
    </div>
  );
}
