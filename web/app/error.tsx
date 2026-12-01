"use client";

export default function Error({ reset }: { error: Error; reset: () => void }) {
  return (
    <div className="glass hud-corners space-y-4 p-6" role="alert">
      <h1 className="font-heading text-5xl leading-none">The page could not load.</h1>
      <p className="max-w-xl text-sm leading-6 text-muted-foreground">
        Something went wrong reading this view. Your Mimiq, if you have one, is unchanged. Try the page again.
      </p>
      <button type="button" onClick={() => reset()} className="rounded-lg bg-[#d6ff4a] px-4 py-2 text-sm font-semibold text-[#142006]">
        Try again
      </button>
    </div>
  );
}
