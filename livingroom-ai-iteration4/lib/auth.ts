import "server-only";
import { cache } from "react";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { isSupabaseEnabled } from "./config";
import { localStore } from "./database/local-store";
import { createSupabaseStore } from "./database/supabase-store";
import { createServerSupabase } from "./database/supabase-server";
import type { TableStore } from "./database/store";
import { eq, selectOne } from "./database/store";
import { seedSampleWorld } from "./database/seed";
import { SESSION_COOKIE, findAccount, userIdFromToken } from "./local-auth";

export interface Session {
  userId: string;
  email: string | null;
  mode: "local" | "supabase";
  store: TableStore;
}

/**
 * Data created before local accounts existed belonged to this id; the first local
 * account to sign up takes it over, so nothing is lost.
 */
export const LEGACY_LOCAL_USER_ID = "00000000-0000-4000-8000-000000000001";

/**
 * The signed-in user + a data store scoped to them. Cached per request.
 *  - Supabase mode: Supabase Auth (verified with auth.getUser()), data in Postgres with RLS.
 *  - Local mode:    built-in accounts (lib/local-auth.ts), data in .data/livingroom.json.
 * Returns null when nobody is signed in.
 */
export const getSession = cache(async (): Promise<Session | null> => {
  if (!isSupabaseEnabled()) {
    await connection();
    const token = (await cookies()).get(SESSION_COOKIE)?.value;
    const userId = await userIdFromToken(token);
    if (!userId) return null;
    const account = await findAccount(userId);
    const session: Session = { userId, email: account?.email ?? null, mode: "local", store: localStore };
    await ensureProfile(session, account?.name || "Friend", false);
    return session;
  }

  const supabase = await createServerSupabase();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return null;
  const session: Session = { userId: user.id, email: user.email ?? null, mode: "supabase", store: createSupabaseStore(supabase) };
  await ensureProfile(session, (user.user_metadata?.display_name as string) || user.email?.split("@")[0] || "Friend", false);
  return session;
});

export async function requireSession(): Promise<Session> {
  const s = await getSession();
  if (!s) redirect("/login");
  return s;
}

/** Creates the profile row if missing; optionally moves the sample world in. */
export async function ensureProfile(s: Session, displayName: string, seed: boolean) {
  const existing = await selectOne(s.store, "profiles", [eq("id", s.userId)]);
  if (existing) return;
  await s.store.insert("profiles", [{ id: s.userId, display_name: displayName, settings: {} }]);
  if (seed) await seedSampleWorld(s.store, s.userId);
}
