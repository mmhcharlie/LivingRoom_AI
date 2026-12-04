import { DoorClosed } from "lucide-react";
import { EmptyState } from "@/components/ui/EmptyState";
import { ButtonLink } from "@/components/ui/primitives";

export default function NotFound() {
  return (
    <div className="flex min-h-dvh items-center justify-center bg-bg">
      <EmptyState
        icon={<DoorClosed className="h-8 w-8" strokeWidth={1.6} />}
        title="This door doesn’t lead anywhere"
        action={<ButtonLink href="/worlds">Go back home</ButtonLink>}
      >
        The room you were looking for isn’t here — maybe it hasn’t been built yet.
      </EmptyState>
    </div>
  );
}
