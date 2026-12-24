export function PlaceIdentity({
  discovery,
  compact = false,
}: {
  discovery: {
    name: string;
    localName?: string | null;
    region?: string | null;
    state?: string | null;
    country?: string | null;
  };
  compact?: boolean;
}) {
  const Heading = compact ? "h2" : "h1";
  return (
    <div className={compact ? "pr-7" : "min-w-0"}>
      <p className="mb-2 text-sm text-[var(--muted)]">
        {[discovery.region, discovery.state, discovery.country]
          .filter(Boolean)
          .join(" · ") || "Geography not recorded"}
      </p>
      <Heading
        className={`break-words font-semibold tracking-tight ${compact ? "text-xl" : "text-3xl sm:text-4xl"}`}
      >
        {discovery.name}
      </Heading>
      {discovery.localName ? (
        <p className="place-identity-local mt-2 text-[var(--muted)]">
          {discovery.localName}
        </p>
      ) : null}
    </div>
  );
}
