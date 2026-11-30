export default function Loading() {
  return (
    <div className="space-y-4" aria-busy="true" aria-live="polite">
      <p className="text-sm text-muted-foreground">Loading the book…</p>
      <div className="h-10 w-2/3 animate-pulse rounded-lg bg-card" />
      <div className="h-24 animate-pulse rounded-xl bg-card" />
      <div className="h-24 animate-pulse rounded-xl bg-card" />
      <div className="h-24 animate-pulse rounded-xl bg-card" />
    </div>
  );
}
