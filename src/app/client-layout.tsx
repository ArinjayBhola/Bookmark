"use client";
import * as React from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  Compass,
  Library,
  House,
  Plus,
  Search,
  PanelLeft,
  LocateFixed,
} from "lucide-react";
import { invalidateDiscoveryQueries } from "@/lib/query-client";
import { useQueryClient } from "@tanstack/react-query";
import { ExploreProvider, useExploreState } from "@/components/explore-context";
import { ConfirmationProvider } from "@/components/confirmation-provider";
import { CommandPalette } from "@/components/command-palette";
import { QuickAddModal } from "@/components/quick-add-modal";
import { Button } from "@/components/ui/button";
import { useKeyboardShortcuts } from "@/hooks/use-keyboard-shortcuts";
export function ClientLayout({ children }: { children: React.ReactNode }) {
  return (
    <ConfirmationProvider>
      <ExploreProvider>
        <LayoutContent>{children}</LayoutContent>
      </ExploreProvider>
    </ConfirmationProvider>
  );
}
function LayoutContent({ children }: { children: React.ReactNode }) {
  const [cmdOpen, setCmdOpen] = React.useState(false);
  const [addOpen, setAddOpen] = React.useState(false);
  const {
    directoryVisible,
    setDirectoryVisible,
    locationVisible,
    setLocationVisible,
    setMobileView,
  } = useExploreState();
  const pathname = usePathname();
  const router = useRouter();
  const queryClient = useQueryClient();
  const searchButton = React.useRef<HTMLButtonElement>(null);
  const addButton = React.useRef<HTMLButtonElement>(null);
  useKeyboardShortcuts({
    onToggleCommandPalette: () => setCmdOpen((v) => !v),
    onToggleQuickAdd: () => setAddOpen((v) => !v),
  });
  React.useEffect(() => {
    const add = () => setAddOpen(true);
    window.addEventListener("terrain:add", add);
    return () => window.removeEventListener("terrain:add", add);
  }, []);
  const nav = [
    { href: "/", label: "Explore", icon: Compass },
    { href: "/tracking", label: "Archive", icon: Library },
    { href: "/home", label: "Home", icon: House },
  ];
  return (
    <div className="flex h-dvh w-full flex-col overflow-hidden md:pl-[88px]">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:absolute focus:z-50 focus:bg-white focus:p-4"
      >
        Skip to content
      </a>
      <aside
        aria-label="Workspace navigation"
        className="workspace-rail fixed inset-y-0 left-0 z-40 hidden w-[88px] flex-col items-center border-r bg-[var(--surface)] py-5 md:flex"
      >
        <Link
          href="/"
          aria-label="Terrain Vault home"
          className="workspace-brand mb-10 flex size-11 items-center justify-center rounded-full bg-[var(--accent)] text-white"
        >
          <Compass className="size-6" strokeWidth={1.5} />
        </Link>
        <nav
          aria-label="Main navigation"
          className="flex w-full flex-1 flex-col items-center gap-3"
        >
          {nav.slice(0, 2).map((item) => (
            <Link
              key={item.href}
              href={item.href}
              aria-current={pathname === item.href ? "page" : undefined}
              className={`workspace-nav-link flex min-h-[68px] w-[72px] flex-col items-center justify-center gap-2 rounded-[var(--radius-md)] text-xs font-medium ${pathname === item.href ? "bg-[var(--accent-soft)] text-[var(--accent)]" : "text-[var(--muted)] hover:bg-[var(--background)]"}`}
            >
              <item.icon className="size-5" strokeWidth={1.5} />
              {item.label}
            </Link>
          ))}
        </nav>
        <button
          type="button"
          aria-label="Search archive"
          onClick={() => setCmdOpen(true)}
          className="mb-5 flex size-11 items-center justify-center rounded hover:bg-[var(--accent-soft)]"
        >
          <Search className="size-5" />
        </button>
        <Link
          href="/home"
          className="flex flex-col items-center gap-2 text-xs text-[var(--muted)]"
        >
          <House className="size-5" />
          Home
        </Link>
      </aside>
      <header className="workspace-header z-30 flex shrink-0 flex-wrap items-center gap-x-8 gap-y-3 border-b bg-[var(--surface)] px-4 pt-4 md:h-[72px] md:flex-nowrap md:px-8 md:py-0">
        <Link
          href="/"
          className="flex items-center gap-2.5 text-base font-semibold tracking-tight"
        >
          <Compass className="size-6 text-[var(--accent)]" strokeWidth={1.5} />
          <span className="md:hidden lg:inline">Terrain Vault</span>
        </Link>
        <nav
          aria-label="Main navigation"
          className="order-3 flex w-full gap-7 md:hidden"
        >
          {nav.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              aria-current={pathname === item.href ? "page" : undefined}
              className={`flex items-center gap-2 border-b-2 py-3 text-sm font-medium md:py-0 ${pathname === item.href ? "border-[var(--accent)] text-[var(--accent)]" : "border-transparent text-[var(--muted)] hover:text-[var(--foreground)]"}`}
            >
              <item.icon className="size-4" />
              {item.label}
            </Link>
          ))}
        </nav>
        {pathname === "/" ? (
          <div className="order-4 flex w-full items-center gap-2 border-t py-2 md:order-none md:ml-auto md:w-auto md:border-0 md:py-0">
            <Button
              variant={directoryVisible ? "secondary" : "ghost"}
              aria-pressed={directoryVisible}
              aria-label={
                directoryVisible
                  ? "Hide place directory"
                  : "Show place directory"
              }
              onClick={() => {
                setDirectoryVisible(!directoryVisible);
                setMobileView(directoryVisible ? "map" : "list");
              }}
            >
              <PanelLeft />
              <span>{directoryVisible ? "Hide places" : "Show places"}</span>
            </Button>
            <Button
              variant={locationVisible ? "secondary" : "ghost"}
              aria-pressed={locationVisible}
              aria-label={
                locationVisible ? "Hide my location" : "Show my location"
              }
              onClick={() => setLocationVisible(!locationVisible)}
            >
              <LocateFixed />
              <span className="md:hidden lg:inline">My location</span>
            </Button>
          </div>
        ) : null}
        <div
          className={`ml-auto flex items-center gap-2 ${pathname === "/" ? "md:ml-0" : ""}`}
        >
          <Button
            ref={searchButton}
            variant="ghost"
            aria-label="Search archive (Ctrl or Command K)"
            onClick={() => setCmdOpen(true)}
          >
            <Search />
            <span className="hidden lg:inline">Find a place</span>
            <kbd className="ml-3 hidden text-xs font-normal text-[var(--muted)] lg:inline">
              Ctrl K
            </kbd>
          </Button>
          <Button
            ref={addButton}
            onClick={() => setAddOpen(true)}
            aria-label="Add discovery"
          >
            <Plus />
            <span className="hidden sm:inline">Add discovery</span>
            <span className="sm:hidden">Add</span>
          </Button>
        </div>
      </header>
      <main
        id="main-content"
        tabIndex={-1}
        className="relative min-h-0 flex-1 overflow-y-auto outline-none"
      >
        {children}
      </main>
      <CommandPalette
        open={cmdOpen}
        onOpenChange={(open) => {
          setCmdOpen(open);
          if (!open) searchButton.current?.focus();
        }}
        onOpenQuickAdd={() => setAddOpen(true)}
        onSelectDiscovery={(id) => router.push(`/dossier/${id}`)}
      />
      <QuickAddModal
        open={addOpen}
        onOpenChange={(open) => {
          setAddOpen(open);
          if (!open) addButton.current?.focus();
        }}
        onSuccess={(d) => {
          invalidateDiscoveryQueries(queryClient);
          router.push(`/dossier/${d.id}`);
          router.refresh();
        }}
      />
    </div>
  );
}
