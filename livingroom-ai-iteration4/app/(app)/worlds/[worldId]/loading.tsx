/** Soft skeleton while a world page loads — no spinners. */
export default function Loading() {
  return (
    <div className="flex-1 animate-fade-in px-5 pt-8 sm:px-8 lg:pt-12" aria-busy="true" aria-label="Loading">
      <div className="mx-auto max-w-4xl space-y-4">
        <div className="h-3 w-24 animate-pulse rounded-full bg-sand" />
        <div className="h-9 w-64 animate-pulse rounded-2xl bg-sand" />
        <div className="h-4 w-80 max-w-full animate-pulse rounded-full bg-sand/70" />
        <div className="grid gap-4 pt-6 md:grid-cols-2">
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="h-36 animate-pulse rounded-(--radius-card) bg-surface/70 ring-1 ring-line" style={{ animationDelay: `${i * 120}ms` }} />
          ))}
        </div>
      </div>
    </div>
  );
}
