import { ArrowRight, BookHeart, Lock, Sparkles, UsersRound } from "lucide-react";
import { FEATURES } from "@/lib/features";
import Link from "next/link";
import { Logo } from "@/components/ui/Logo";
import { ButtonLink, Chip } from "@/components/ui/primitives";
import { ThemeToggle } from "@/components/layout/ThemeToggle";
import { HeroScene } from "@/components/landing/HeroScene";

export default function LandingPage() {
  return (
    <div className="relative min-h-dvh overflow-hidden bg-bg">
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            "radial-gradient(42rem 28rem at 0% 0%, var(--glow-a), transparent 70%), radial-gradient(38rem 26rem at 100% 30%, var(--glow-b), transparent 70%), radial-gradient(36rem 22rem at 30% 110%, var(--glow-c), transparent 70%)",
        }}
      />

      <header className="relative mx-auto flex max-w-6xl items-center justify-between px-6 py-6">
        <Logo />
        <div className="flex items-center gap-1">
          {FEATURES.settings && <ThemeToggle />}
          <Link href="/login" className="rounded-full px-4 py-2 text-[15px] font-semibold text-ink-soft transition-colors hover:bg-sand/60 hover:text-ink">
            Sign in
          </Link>
        </div>
      </header>

      <main className="relative mx-auto grid max-w-6xl items-center gap-16 px-6 pt-6 pb-24 lg:grid-cols-[1.05fr_1fr] lg:gap-10 lg:pt-16">
        <div className="animate-fade-up">
          <Chip tone="lavender" icon={<Sparkles className="h-3.5 w-3.5" strokeWidth={2} />}>
            A small world that remembers
          </Chip>

          <h1 className="mt-7">
            <span className="block font-display text-xl text-ink-soft">LivingRoom AI</span>
            <span className="mt-3 block text-[2.6rem] leading-[1.08] text-balance text-ink sm:text-[3.4rem]">
              Create a small world.
              <br />
              <span className="italic text-peach-ink">Meet characters</span> who remember you.
            </span>
          </h1>

          <p className="mt-6 max-w-lg text-[17px] leading-relaxed text-pretty text-ink-soft">
            A quiet place to spend time with a few familiar faces. They have their own moods, friendships and
            secrets — and they remember the things you share with them.
          </p>

          <div className="mt-9 flex flex-wrap items-center gap-3">
            <ButtonLink href="/worlds" size="lg">
              Enter your world <ArrowRight className="h-[18px] w-[18px]" />
            </ButtonLink>
            <ButtonLink href="/signup" size="lg" variant="outline">
              Create an account
            </ButtonLink>
          </div>
        </div>

        <HeroScene />
      </main>

      <section className="relative mx-auto grid max-w-5xl gap-4 px-6 pb-20 sm:grid-cols-3">
        {[
          { icon: BookHeart, tint: "bg-rose-soft text-rose-ink", title: "They remember", body: "Promises, favourite things, the night you stayed up talking." },
          { icon: UsersRound, tint: "bg-sage-soft text-sage-ink", title: "They have each other", body: "Friendships, small grudges, and inside jokes you weren't part of." },
          { icon: Lock, tint: "bg-lavender-soft text-lavender-ink", title: "They keep secrets", body: "Everyone knows different things. Some of it, only they know." },
        ].map(({ icon: Icon, tint, title, body }, i) => (
          <div
            key={title}
            className="animate-fade-up rounded-3xl bg-surface/70 p-6 ring-1 ring-line backdrop-blur-sm"
            style={{ animationDelay: `${300 + i * 90}ms` }}
          >
            <span className={`grid h-10 w-10 place-items-center rounded-2xl ${tint}`}>
              <Icon className="h-5 w-5" strokeWidth={1.9} />
            </span>
            <h3 className="mt-4 text-lg text-ink">{title}</h3>
            <p className="mt-1 text-[15px] text-ink-soft">{body}</p>
          </div>
        ))}
      </section>

      <footer className="relative pb-10 text-center text-sm text-ink-faint">Made for quiet evenings.</footer>
    </div>
  );
}
