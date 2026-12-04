"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { isSupabaseEnabled } from "@/lib/config";
import { createServerSupabase } from "@/lib/database/supabase-server";
import { localStore } from "@/lib/database/local-store";
import { eq, selectOne } from "@/lib/database/store";
import { LEGACY_LOCAL_USER_ID, ensureProfile } from "@/lib/auth";
import { SESSION_COOKIE, accountCount, authenticate, createSessionToken, registerAccount } from "@/lib/local-auth";

export interface AuthState {
  error?: string;
  message?: string;
  /** Echo of what was typed (never the password), so the form keeps it after an error. */
  values?: { name?: string; email?: string };
}

const UNREACHABLE = "We couldn't reach the sign-in service. Please check your connection and try again.";
const friendly = (m: string) => (!m || /fetch|network|ECONN/i.test(m) ? UNREACHABLE : m);
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const safeNext = (v: FormDataEntryValue | null) => {
  const s = typeof v === "string" ? v : "";
  return s.startsWith("/") && !s.startsWith("//") ? s : "/worlds";
};

async function setLocalSession(userId: string) {
  const { token, expires } = await createSessionToken(userId);
  (await cookies()).set(SESSION_COOKIE, token, { httpOnly: true, sameSite: "lax", path: "/", expires });
}

export async function signIn(_prev: AuthState, form: FormData): Promise<AuthState> {
  const email = String(form.get("email") ?? "").trim();
  const password = String(form.get("password") ?? "");
  const values = { email };
  if (!email || !password) return { error: "Please fill in your email and password.", values };

  if (!isSupabaseEnabled()) {
    const account = await authenticate(email, password);
    if (!account) return { error: "That email and password don't match.", values };
    await setLocalSession(account.id);
    redirect(safeNext(form.get("next")));
  }

  const supabase = await createServerSupabase();
  const { error } = await supabase.auth.signInWithPassword({ email, password }).catch(() => ({ error: { message: "" } }));
  if (error) return { error: error.message === "Invalid login credentials" ? "That email and password don't match." : friendly(error.message), values };
  redirect(safeNext(form.get("next")));
}

export async function signUp(_prev: AuthState, form: FormData): Promise<AuthState> {
  const name = String(form.get("name") ?? "").trim().slice(0, 40);
  const email = String(form.get("email") ?? "").trim().slice(0, 200);
  const password = String(form.get("password") ?? "");
  const values = { name, email };
  if (!name) return { error: "Please tell us what to call you.", values };
  if (!EMAIL.test(email)) return { error: "That email doesn't look quite right.", values };
  if (password.length < 8) return { error: "Please use a password with at least 8 characters.", values };
  const invite = process.env.LIVINGROOM_INVITE_CODE?.trim();
  if (invite && String(form.get("invite") ?? "").trim().toLowerCase() !== invite.toLowerCase()) {
    return { error: "That invite code isn't right — ask whoever shared the link.", values };
  }

  if (!isSupabaseEnabled()) {
    // Worlds made before accounts existed go to the first person who signs up.
    const legacy = (await accountCount()) === 0 && (await selectOne(localStore, "profiles", [eq("id", LEGACY_LOCAL_USER_ID)]));
    const { account, error } = await registerAccount({ email, password, name }, { adoptId: legacy ? LEGACY_LOCAL_USER_ID : undefined });
    if (error || !account) return { error: error ?? "Something went wrong. Please try again.", values };
    if (legacy) {
      await localStore.update("profiles", [eq("id", account.id)], { display_name: name });
    } else {
      await ensureProfile({ userId: account.id, email, mode: "local", store: localStore }, name, true);
    }
    await setLocalSession(account.id);
    redirect("/worlds");
  }

  const supabase = await createServerSupabase();
  const { data, error } = await supabase.auth
    .signUp({ email, password, options: { data: { display_name: name } } })
    .catch(() => ({ data: { session: null }, error: { message: "" } }));
  if (error) return { error: friendly(error.message), values };
  if (!data.session) return { values, message: "Almost there — check your inbox to confirm your email, then sign in." };
  redirect("/worlds");
}

export async function signOut() {
  if (isSupabaseEnabled()) {
    const supabase = await createServerSupabase();
    await supabase.auth.signOut();
  } else {
    (await cookies()).delete(SESSION_COOKIE);
  }
  redirect("/");
}
