export function Skeleton({ className = 'h-5 w-full' }: { className?: string }) {
  return (
    <div
      aria-hidden="true"
      className={`animate-pulse rounded-[8px] bg-[var(--bg-hover)] ${className}`}
    />
  );
}
