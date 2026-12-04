"use client";

import { PanelRight } from "lucide-react";
import { Button } from "@/components/ui/primitives";
import { useShell } from "./ShellContext";
import { cn } from "@/lib/cn";

/** Opens the characters + world status drawer on screens without the right sidebar. */
export function PeopleButton({ label = "World details", className }: { label?: string; className?: string }) {
  const { openPeople } = useShell();
  return (
    <Button variant="soft" size="sm" onClick={openPeople} className={cn("xl:hidden", className)}>
      <PanelRight className="h-4 w-4" strokeWidth={1.9} />
      <span className="hidden sm:inline">{label}</span>
    </Button>
  );
}
