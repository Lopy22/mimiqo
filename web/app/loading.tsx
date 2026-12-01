export default function Loading() {
  return (
    <div className="space-y-6" aria-busy="true" aria-live="polite">
      <p className="font-mono text-[11px] tracking-[0.22em] text-[#3ee0c3] uppercase">Tuning the book</p>
      <div className="panel h-40 animate-pulse" />
      <div className="grid gap-3 sm:grid-cols-3">
        <div className="panel h-28 animate-pulse" />
        <div className="panel h-28 animate-pulse" />
        <div className="panel h-28 animate-pulse" />
      </div>
    </div>
  );
}
