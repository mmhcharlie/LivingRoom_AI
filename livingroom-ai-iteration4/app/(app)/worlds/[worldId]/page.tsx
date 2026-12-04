import type { Metadata } from "next";
import { ChatRoom } from "@/components/chat/ChatRoom";
import { requireSession } from "@/lib/auth";
import { getMembers, getOwnedWorldRow, getWorldBundle } from "@/lib/database/repo/worlds";
import { recentMessages } from "@/lib/database/repo/content";

export async function generateMetadata({ params }: PageProps<"/worlds/[worldId]">): Promise<Metadata> {
  const { worldId } = await params;
  const s = await requireSession();
  const w = await getOwnedWorldRow(s, worldId);
  return { title: w.name };
}

export default async function WorldChatPage({ params }: PageProps<"/worlds/[worldId]">) {
  const { worldId } = await params;
  const s = await requireSession();
  const [bundle, members] = await Promise.all([getWorldBundle(s, worldId), getMembers(s, worldId)]);
  const messages = await recentMessages(s, worldId, 80, members);

  return <ChatRoom world={bundle.world} cast={bundle.cast} initialMessages={messages} />;
}
