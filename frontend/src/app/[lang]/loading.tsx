/** Instant soft-nav feedback for locale routes (landing / auth). */
export default function LocaleLoading() {
  return (
    <div className="min-h-dvh bg-canvas text-ink" aria-busy="true" aria-live="polite">
      <div className="mx-auto max-w-6xl px-4 pt-24 sm:px-6">
        <div className="h-8 w-40 animate-pulse rounded-lg bg-surface" />
        <div className="mt-8 space-y-3">
          <div className="h-10 w-3/4 max-w-xl animate-pulse rounded-xl bg-surface" />
          <div className="h-4 w-full max-w-lg animate-pulse rounded-md bg-surface" />
          <div className="h-4 w-5/6 max-w-md animate-pulse rounded-md bg-surface" />
        </div>
      </div>
    </div>
  );
}
