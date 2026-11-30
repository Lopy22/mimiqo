"use client";

export default function Error({ reset }: { error: Error; reset: () => void }) {
  return (
    <div className="space-y-4" role="alert">
      <h1 className="font-heading text-3xl">The page could not load.</h1>
      <p className="max-w-xl text-sm leading-6 text-muted-foreground">
        Something went wrong reading this view. Your Echo, if you have one, is unchanged. Try the page again.
      </p>
      <button
        type="button"
        onClick={() => reset()}
        className="rounded-lg bg-primary px-3 py-2 text-sm font-medium text-primary-foreground"
      >
        Try again
      </button>
    </div>
  );
}
