import type { Metadata } from "next";
import { House, Plus, Sofa } from "lucide-react";
import { RoomPanel, MobileNavButton } from "@/components/layout/AppShell";
import { Greeting } from "@/components/world/Greeting";
import { NewWorldCard, WorldCard } from "@/components/world/WorldCard";
import { Logo } from "@/components/ui/Logo";
import { EmptyState } from "@/components/ui/EmptyState";
import { Button, ButtonLink } from "@/components/ui/primitives";
import { requireSession } from "@/lib/auth";
import { getDashboard } from "@/lib/database/repo/worlds";
import { getSettings } from "@/lib/database/repo/profile";
import { seedSampleAction } from "@/app/actions/worlds";

export const metadata: Metadata = { title: "Your worlds" };

export default async function WorldsPage() {
  const s = await requireSession();
  const [worlds, settings] = await Promise.all([getDashboard(s), getSettings(s)]);

  return (
    <RoomPanel>
      <div className="scroll-soft flex-1 overflow-y-auto">
        <div
          aria-hidden
          className="pointer-events-none absolute inset-x-0 top-0 h-72"
          style={{
            background:
              "radial-gradient(40rem 16rem at 12% -10%, var(--glow-a), transparent 70%), radial-gradient(34rem 14rem at 85% -20%, var(--glow-b), transparent 70%)",
          }}
        />

        <div className="relative mx-auto max-w-6xl px-5 pt-5 pb-16 sm:px-8 lg:px-12 lg:pt-14">
          <div className="mb-6 flex items-center gap-2 lg:hidden">
            <MobileNavButton />
            <Logo href="/worlds" />
          </div>

          <header className="animate-fade-up">
            <Greeting name={settings.displayName} />
            <p className="mt-2 text-[17px] text-ink-soft">
              {worlds.length ? "Where would you like to spend some time?" : "Let’s make a little place for you."}
            </p>
          </header>

          {worlds.length === 0 ? (
            <EmptyState
              className="mt-6"
              icon={<House className="h-8 w-8" strokeWidth={1.6} />}
              title="You haven't created a world yet."
              action={
                <div className="flex flex-wrap justify-center gap-3">
                  <ButtonLink href="/worlds/new">
                    <Plus className="h-4 w-4" /> Create your first world
                  </ButtonLink>
                  <form action={seedSampleAction}>
                    <Button variant="outline">
                      <Sofa className="h-4 w-4" /> Move into the sample apartment
                    </Button>
                  </form>
                </div>
              }
            >
              A world can be a college apartment, a rainy café, an island house — anywhere you’d like to spend your evenings.
            </EmptyState>
          ) : (
            <section className="mt-10 lg:mt-12">
              <div className="mb-5 flex items-end justify-between">
                <h2 className="text-xl text-ink">Your worlds</h2>
                <p className="text-sm text-ink-faint">
                  {worlds.length} {worlds.length === 1 ? "place" : "places"}
                </p>
              </div>
              <div className="grid gap-6 md:grid-cols-2 2xl:grid-cols-3">
                {worlds.map((w, i) => (
                  <WorldCard key={w.world.id} summary={w} index={i} />
                ))}
                <NewWorldCard index={worlds.length} />
              </div>
            </section>
          )}
        </div>
      </div>
    </RoomPanel>
  );
}
