import { AppShell } from "@/components/layout/AppShell";
import { requireSession } from "@/lib/auth";
import { listWorldRows } from "@/lib/database/repo/worlds";
import { getSettings } from "@/lib/database/repo/profile";
import type { WorldCover } from "@/types";

/** Authenticated area. Redirects to /login when signed out (Supabase mode). */
export default async function AppLayout({ children }: LayoutProps<"/">) {
  const s = await requireSession();
  const [settings, worlds] = await Promise.all([getSettings(s), listWorldRows(s)]);
  return (
    <AppShell
      user={{ name: settings.displayName, email: s.email, mode: s.mode }}
      worlds={worlds.map((w) => ({ id: w.id, name: w.name, cover: w.cover as WorldCover }))}
    >
      {children}
    </AppShell>
  );
}
