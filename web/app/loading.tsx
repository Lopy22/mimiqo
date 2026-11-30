export default function Loading() {
  return (
    <div className="space-y-4" aria-busy="true" aria-live="polite">
      <p className="text-sm tracking-[0.18em] text-[#3de0ff] uppercase">Loading the book…</p>
      <div className="glass h-28 animate-pulse" />
      <div className="grid gap-3 sm:grid-cols-3">
        <div className="glass h-24 animate-pulse" />
        <div className="glass h-24 animate-pulse" />
        <div className="glass h-24 animate-pulse" />
      </div>
    </div>
  );
}
