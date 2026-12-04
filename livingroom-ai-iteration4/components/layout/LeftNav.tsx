"use client";

import Link from "next/link";
import { FEATURES } from "@/lib/features";
import { usePathname } from "next/navigation";
import {
  BookHeart,
  ChartNoAxesColumn,
  Clock3,
  HeartHandshake,
  House,
  LogOut,
  MessageCircleHeart,
  ScrollText,
  Settings2,
  UsersRound,
  type LucideIcon,
} from "lucide-react";
import { cn } from "@/lib/cn";
import { Logo } from "@/components/ui/Logo";
import { Avatar } from "@/components/ui/Avatar";
import { ThemeToggle } from "./ThemeToggle";
import { coverGradient } from "@/components/world/covers";
import { signOut } from "@/app/actions/auth";
import type { WorldCover } from "@/types";

export interface NavWorld {
  id: string;
  name: string;
  cover: WorldCover;
}
export interface NavUser {
  name: string;
  email: string | null;
  mode: "local" | "supabase";
}

interface NavItem {
  href: string;
  label: string;
  icon: LucideIcon;
  exact?: boolean;
}

export function LeftNav({ user, worlds, onNavigate }: { user: NavUser; worlds: NavWorld[]; onNavigate?: () => void }) {
  const pathname = usePathname();
  const match = pathname.match(/^\/worlds\/([0-9a-f-]{36})/i);
  // Inside a world: that world. Elsewhere: the most recently visited one.
  const world = (match && worlds.find((w) => w.id === match[1])) || worlds[0];

  const isActive = (item: NavItem) =>
    item.exact ? pathname === item.href : pathname === item.href || pathname.startsWith(item.href + "/");

  const worldItems: NavItem[] = world
    ? [
        { href: `/worlds/${world.id}`, label: "Chat", icon: MessageCircleHeart, exact: true },
        { href: `/worlds/${world.id}/characters`, label: "Characters", icon: UsersRound },
        ...(FEATURES.memory ? [{ href: `/worlds/${world.id}/memories`, label: "Memories", icon: BookHeart }] : []),
        ...(FEATURES.relationships ? [{ href: `/worlds/${world.id}/relationships`, label: "Relationships", icon: HeartHandshake }] : []),
        ...(FEATURES.knowledge ? [{ href: `/worlds/${world.id}/knowledge`, label: "Knowledge", icon: ScrollText }] : []),
        ...(FEATURES.timeline ? [{ href: `/worlds/${world.id}/timeline`, label: "Timeline", icon: Clock3 }] : []),
      ]
    : [];

  return (
    <nav className="scroll-soft flex h-full flex-col overflow-y-auto px-4 pt-6 pb-4" aria-label="Main">
      <div className="px-2">
        <Logo href="/worlds" />
      </div>

      <div className="mt-9 space-y-1">
        <NavLink item={{ href: "/worlds", label: "Home", icon: House, exact: true }} active={pathname === "/worlds"} onNavigate={onNavigate} />
      </div>

      {world && (
        <div className="mt-7">
          <Link href={`/worlds/${world.id}`} onClick={onNavigate} className="mb-2 flex items-center gap-2.5 px-3">
            <span className="h-3.5 w-3.5 shrink-0 rounded-full ring-2 ring-surface" style={{ background: coverGradient(world.cover) }} />
            <span className="truncate text-[12px] font-bold tracking-[0.08em] text-ink-faint uppercase">{world.name}</span>
          </Link>
          <div className="space-y-1">
            {worldItems.map((item) => (
              <NavLink key={item.href} item={item} active={isActive(item)} onNavigate={onNavigate} />
            ))}
          </div>
        </div>
      )}

      <div className="mt-auto space-y-1 pt-6">
        {FEATURES.settings && (
          <>
            <NavLink item={{ href: "/usage", label: "AI usage", icon: ChartNoAxesColumn }} active={pathname.startsWith("/usage")} onNavigate={onNavigate} />
            <NavLink item={{ href: "/settings", label: "Settings", icon: Settings2 }} active={pathname.startsWith("/settings")} onNavigate={onNavigate} />
            <ThemeToggle withLabel className="w-full justify-start px-3" />
          </>
        )}

        <div className="mt-3 flex items-center gap-3 rounded-2xl bg-surface/70 px-3 py-2.5 ring-1 ring-line">
          <Avatar name={user.name} accent="peach" size="sm" ring={false} />
          <div className="min-w-0 flex-1 leading-tight">
            <p className="truncate text-sm font-bold text-ink">{user.name}</p>
            <p className="truncate text-xs text-ink-faint">{user.email ?? "Signed in"}</p>
          </div>
          <form action={signOut}>
            <button aria-label="Sign out" title="Sign out" className="grid h-8 w-8 place-items-center rounded-full text-ink-faint hover:bg-sand/70 hover:text-ink">
              <LogOut className="h-4 w-4" strokeWidth={1.9} />
            </button>
          </form>
        </div>
      </div>
    </nav>
  );
}

function NavLink({ item, active, onNavigate }: { item: NavItem; active: boolean; onNavigate?: () => void }) {
  const Icon = item.icon;
  return (
    <Link
      href={item.href}
      onClick={onNavigate}
      aria-current={active ? "page" : undefined}
      className={cn(
        "flex h-11 items-center gap-3 rounded-2xl px-3 text-[15px] font-semibold transition-all duration-200",
        active ? "bg-surface text-ink shadow-soft ring-1 ring-line" : "text-ink-soft hover:bg-surface/60 hover:text-ink",
      )}
    >
      <Icon className={cn("h-[18px] w-[18px]", active && "text-peach-ink")} strokeWidth={1.9} />
      {item.label}
    </Link>
  );
}
