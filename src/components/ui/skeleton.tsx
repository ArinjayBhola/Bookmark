import { cn } from "@/lib/utils";

function Skeleton({
  className,
  ...props
}: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={cn(
        "rounded-[var(--radius-sm)] bg-[var(--surface-muted)]",
        className,
      )}
      {...props}
    />
  );
}

export { Skeleton };
