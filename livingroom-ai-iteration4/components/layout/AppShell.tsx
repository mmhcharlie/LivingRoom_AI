"use client";

import type { ReactNode } from "react";
import { Menu } from "lucide-react";
import { Drawer } from "@/components/ui/Drawer";
import { IconButton } from "@/components/ui/primitives";
import { cn } from "@/lib/cn";
import { LeftNav, type NavUser, type NavWorld } from "./LeftNav";
import { ShellProvider, useShell } from "./ShellContext";

/**
 * Three-area layout:
 *  LEFT   — navigation (drawer below lg)
 *  CENTER — the "room" panel (<RoomPanel>)
 *  RIGHT  — contextual sidebar from world pages (drawer below xl)
 */
export function AppShell({ children, user, worlds }: { children: ReactNode; user: NavUser; worlds: NavWorld[] }) {
  return (
    <ShellProvider>
      <ShellFrame user={user} worlds={worlds}>
        {children}
      </ShellFrame>
    </ShellProvider>
  );
}

function ShellFrame({ children, user, worlds }: { children: ReactNode; user: NavUser; worlds: NavWorld[] }) {
  const { navOpen, closeNav } = useShell();
  return (
    <div className="flex h-dvh overflow-hidden bg-bg-deep">
      <aside className="hidden w-[260px] shrink-0 lg:block">
        <LeftNav user={user} worlds={worlds} />
      </aside>
      <Drawer open={navOpen} onClose={closeNav} side="left" label="Navigation" className="lg:hidden">
        <LeftNav user={user} worlds={worlds} onNavigate={closeNav} />
      </Drawer>
      <div className="flex min-w-0 flex-1">{children}</div>
    </div>
  );
}

/** The soft, slightly floating center surface. */
export function RoomPanel({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <main
      className={cn(
        "relative flex min-w-0 flex-1 flex-col overflow-hidden bg-bg",
        "lg:my-3 lg:mr-3 lg:rounded-[2rem] lg:shadow-float lg:ring-1 lg:ring-line",
        className,
      )}
    >
      {children}
    </main>
  );
}

export function MobileNavButton({ className }: { className?: string }) {
  const { openNav } = useShell();
  return (
    <IconButton label="Open navigation" onClick={openNav} className={cn("lg:hidden", className)}>
      <Menu className="h-5 w-5" strokeWidth={1.9} />
    </IconButton>
  );
}
