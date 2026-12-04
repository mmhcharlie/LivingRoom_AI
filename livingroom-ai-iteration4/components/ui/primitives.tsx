import Link from "next/link";
import type { ComponentProps, ReactNode } from "react";
import { cn } from "@/lib/cn";

/* ───────────────────────── Button ───────────────────────── */

type Variant = "primary" | "soft" | "ghost" | "outline";
type BtnSize = "sm" | "md" | "lg";

const variantCls: Record<Variant, string> = {
  primary:
    "bg-primary text-on-primary shadow-soft hover:bg-primary-hover hover:-translate-y-px hover:shadow-float",
  soft: "bg-sand/70 text-ink hover:bg-sand",
  ghost: "text-ink-soft hover:bg-sand/60 hover:text-ink",
  outline: "bg-surface text-ink ring-1 ring-line-strong hover:ring-ink-faint/50 hover:-translate-y-px shadow-soft",
};
const sizeCls: Record<BtnSize, string> = {
  sm: "h-9 px-3.5 text-sm gap-1.5",
  md: "h-11 px-5 text-[15px] gap-2",
  lg: "h-13 px-7 text-base gap-2.5",
};

export function buttonClasses(variant: Variant = "primary", size: BtnSize = "md", className?: string) {
  return cn(
    "inline-flex items-center justify-center rounded-full font-semibold whitespace-nowrap",
    "transition-all duration-200 ease-(--ease-soft) disabled:opacity-45 disabled:pointer-events-none",
    variantCls[variant],
    sizeCls[size],
    className,
  );
}

export function Button({
  variant,
  size,
  className,
  ...props
}: ComponentProps<"button"> & { variant?: Variant; size?: BtnSize }) {
  return <button className={buttonClasses(variant, size, className)} {...props} />;
}

export function ButtonLink({
  variant,
  size,
  className,
  ...props
}: ComponentProps<typeof Link> & { variant?: Variant; size?: BtnSize }) {
  return <Link className={buttonClasses(variant, size, className)} {...props} />;
}

export function IconButton({
  label,
  className,
  children,
  ...props
}: ComponentProps<"button"> & { label: string }) {
  return (
    <button
      aria-label={label}
      title={label}
      className={cn(
        "grid h-10 w-10 place-items-center rounded-full text-ink-soft transition-colors duration-200",
        "hover:bg-sand/70 hover:text-ink disabled:opacity-40 disabled:pointer-events-none",
        className,
      )}
      {...props}
    >
      {children}
    </button>
  );
}

/* ───────────────────────── Card ───────────────────────── */

export function Card({
  className,
  interactive,
  ...props
}: ComponentProps<"div"> & { interactive?: boolean }) {
  return (
    <div
      className={cn(
        "rounded-(--radius-card) bg-surface shadow-soft ring-1 ring-line",
        interactive &&
          "transition-all duration-300 ease-(--ease-soft) hover:-translate-y-0.5 hover:shadow-float",
        className,
      )}
      {...props}
    />
  );
}

/* ───────────────────────── Chip ───────────────────────── */

export function Chip({
  children,
  tone = "sand",
  icon,
  className,
}: {
  children: ReactNode;
  tone?: "sand" | "lavender" | "sage" | "rose" | "peach" | "sky" | "butter";
  icon?: ReactNode;
  className?: string;
}) {
  const tones = {
    sand: "bg-sand/70 text-ink-soft",
    lavender: "bg-lavender-soft text-lavender-ink",
    sage: "bg-sage-soft text-sage-ink",
    rose: "bg-rose-soft text-rose-ink",
    peach: "bg-peach-soft text-peach-ink",
    sky: "bg-sky-soft text-sky-ink",
    butter: "bg-butter-soft text-butter-ink",
  } as const;
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[13px] font-semibold leading-none",
        tones[tone],
        className,
      )}
    >
      {icon}
      {children}
    </span>
  );
}

/* ───────────────────────── Eyebrow / small label ───────────────────────── */

export function Eyebrow({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <p className={cn("text-[12px] font-bold tracking-[0.08em] text-ink-faint uppercase", className)}>{children}</p>
  );
}
