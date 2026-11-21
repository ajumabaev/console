/** Soft-nav skeleton inside dashboard shell (avoids blank stall). */
export default function DashboardLoading() {
  return (
    <div className="min-h-0 flex-1 bg-canvas p-4 sm:p-6" aria-busy="true" aria-live="polite">
      <div className="mx-auto max-w-[1152px] space-y-4">
        <div className="h-7 w-48 animate-pulse rounded-lg bg-surface" />
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="h-24 animate-pulse rounded-2xl bg-surface" />
          ))}
        </div>
        <div className="h-64 animate-pulse rounded-2xl bg-surface" />
      </div>
    </div>
  );
}
