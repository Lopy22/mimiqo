"use client";

export default function Error({ reset }: { error: Error; reset: () => void }) {
  return (
    <div className="stack" role="alert">
      <h1>The page could not load.</h1>
      <p className="hero-copy">The book did not come back. Your Mimiq, if you have one, is unchanged.</p>
      <button type="button" className="btn btn-primary" onClick={() => reset()}>Try again</button>
    </div>
  );
}
