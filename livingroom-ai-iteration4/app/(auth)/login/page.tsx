import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { AuthShell } from "@/components/auth/AuthShell";
import { AuthForm } from "@/components/auth/AuthForm";
import { getSession } from "@/lib/auth";
import { isSupabaseEnabled } from "@/lib/config";

export const metadata: Metadata = { title: "Sign in" };

export default async function LoginPage({ searchParams }: PageProps<"/login">) {
  if (await getSession()) redirect("/worlds");
  const { next } = await searchParams;
  return (
    <AuthShell title="Welcome back" subtitle="Everyone’s been wondering where you went." local={!isSupabaseEnabled()}>
      <AuthForm mode="login" next={typeof next === "string" ? next : undefined} />
    </AuthShell>
  );
}
