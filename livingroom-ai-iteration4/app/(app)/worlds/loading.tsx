import { RoomPanel } from "@/components/layout/AppShell";

export default function Loading() {
  return (
    <RoomPanel>
      <div className="mx-auto w-full max-w-6xl animate-fade-in px-5 pt-10 sm:px-8 lg:px-12 lg:pt-14" aria-busy="true" aria-label="Loading">
        <div className="h-10 w-72 max-w-full animate-pulse rounded-2xl bg-sand" />
        <div className="mt-3 h-4 w-64 animate-pulse rounded-full bg-sand/70" />
        <div className="mt-12 grid gap-6 md:grid-cols-2">
          {[0, 1].map((i) => (
            <div key={i} className="h-80 animate-pulse rounded-(--radius-card) bg-surface/70 ring-1 ring-line" />
          ))}
        </div>
      </div>
    </RoomPanel>
  );
}
