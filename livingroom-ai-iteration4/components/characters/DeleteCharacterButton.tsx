"use client";

import type { ReactNode } from "react";
import { ConfirmButton } from "@/components/ui/ConfirmButton";
import { deleteCharacterAction } from "@/app/actions/characters";

export function DeleteCharacterButton({ worldId, characterId, name, children }: { worldId: string; characterId: string; name: string; children: ReactNode }) {
  return (
    <ConfirmButton
      variant="ghost"
      size="sm"
      title={`Say goodbye to ${name}?`}
      body={`${name} will leave this world for good, along with their memories, relationships and the messages they wrote. This can’t be undone.`}
      confirmLabel={`Remove ${name}`}
      onConfirm={() => deleteCharacterAction(worldId, characterId)}
    >
      {children}
    </ConfirmButton>
  );
}
