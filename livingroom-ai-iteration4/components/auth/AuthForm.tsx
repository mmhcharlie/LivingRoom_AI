"use client";

import Link from "next/link";
import { useActionState } from "react";
import { signIn, signUp, type AuthState } from "@/app/actions/auth";
import { Field, FormError, Input } from "@/components/ui/form";
import { Button } from "@/components/ui/primitives";

export function AuthForm({ mode, next, needsInvite }: { mode: "login" | "signup"; next?: string; needsInvite?: boolean }) {
  const [state, action, pending] = useActionState<AuthState, FormData>(mode === "login" ? signIn : signUp, {});
  return (
    <form action={action} className="space-y-4">
      {next && <input type="hidden" name="next" value={next} />}
      {mode === "signup" && (
        <Field label="What should everyone call you?" htmlFor="name">
          <Input id="name" name="name" autoComplete="nickname" required maxLength={40} placeholder="Caiyue" defaultValue={state.values?.name} key={`n-${state.values?.name ?? ""}`} />
        </Field>
      )}
      <Field label="Email" htmlFor="email">
        <Input id="email" name="email" type="email" autoComplete="email" required defaultValue={state.values?.email} key={`e-${state.values?.email ?? ""}`} />
      </Field>
      <Field label="Password" htmlFor="password" hint={mode === "signup" ? "At least 8 characters." : undefined}>
        <Input id="password" name="password" type="password" autoComplete={mode === "login" ? "current-password" : "new-password"} required minLength={mode === "signup" ? 8 : undefined} />
      </Field>
      {mode === "signup" && needsInvite && (
        <Field label="Invite code" htmlFor="invite" hint="This space is invite-only — the person who shared the link has the code.">
          <Input id="invite" name="invite" required autoComplete="off" placeholder="cozy-1234" />
        </Field>
      )}
      <FormError>{state.error ? `${state.error} Please enter your password again.` : null}</FormError>
      {state.message && <p className="rounded-2xl bg-sage-soft px-4 py-3 text-sm font-semibold text-sage-ink">{state.message}</p>}
      <Button type="submit" className="w-full" size="lg" disabled={pending}>
        {pending ? "One moment…" : mode === "login" ? "Enter your world" : "Create my account"}
      </Button>
      <p className="text-center text-sm text-ink-soft">
        {mode === "login" ? (
          <>New here? <Link href="/signup" className="font-semibold text-peach-ink hover:underline">Create an account</Link></>
        ) : (
          <>Already have a key? <Link href="/login" className="font-semibold text-peach-ink hover:underline">Sign in</Link></>
        )}
      </p>
    </form>
  );
}
