import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { AuthShell } from "@/components/auth/AuthShell";
import { AuthForm } from "@/components/auth/AuthForm";
import { getSession } from "@/lib/auth";
import { isSupabaseEnabled } from "@/lib/config";

export const metadata: Metadata = { title: "Create an account" };

export default async function SignupPage() {
  if (await getSession()) redirect("/worlds");
  return (
    <AuthShell title="Make yourself at home" subtitle="Create an account to keep your worlds — and everyone in them." local={!isSupabaseEnabled()}>
      <AuthForm mode="signup" needsInvite={Boolean(process.env.LIVINGROOM_INVITE_CODE?.trim())} />
    </AuthShell>
  );
}
