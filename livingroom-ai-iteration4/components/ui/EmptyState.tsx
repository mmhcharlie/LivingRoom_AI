import type { ReactNode } from "react";
import { cn } from "@/lib/cn";

/** Empty pages should never feel blank — a small illustration, a warm sentence, one action. */
export function EmptyState({
  icon,
  title,
  children,
  action,
  className,
}: {
  icon: ReactNode;
  title: string;
  children?: ReactNode;
  action?: ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("mx-auto flex max-w-md animate-fade-up flex-col items-center px-6 py-16 text-center", className)}>
      <div className="relative mb-6">
        <div className="absolute inset-0 -z-10 scale-150 rounded-full bg-peach-soft blur-2xl" />
        <div className="grid h-20 w-20 place-items-center rounded-[1.75rem] bg-surface text-ink-soft shadow-float ring-1 ring-line">
          {icon}
        </div>
      </div>
      <h2 className="text-2xl text-ink">{title}</h2>
      {children && <div className="mt-2 text-pretty text-ink-soft">{children}</div>}
      {action && <div className="mt-7">{action}</div>}
    </div>
  );
}
