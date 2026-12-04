"use client";

import { CloudRain } from "lucide-react";
import { EmptyState } from "@/components/ui/EmptyState";
import { Button } from "@/components/ui/primitives";

export default function Error({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <div className="flex flex-1 items-center justify-center bg-bg lg:my-3 lg:mr-3 lg:rounded-[2rem]">
      <EmptyState icon={<CloudRain className="h-8 w-8" strokeWidth={1.6} />} title="Something went a little sideways." action={<Button onClick={reset}>Try again</Button>}>
        It’s not you. Take a breath, and let’s try that once more.
      </EmptyState>
    </div>
  );
}
