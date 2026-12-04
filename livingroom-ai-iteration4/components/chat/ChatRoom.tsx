"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { Sparkles, UserRoundPlus } from "lucide-react";
import type { CharacterWithBond, ChatMessage, World, WorldEvent } from "@/types";
import type { TurnEvent } from "@/lib/chat/turn";
import { checkInAction, clearChatAction, markSeenAction, passTimeAction } from "@/app/actions/worlds";
import { buttonClasses } from "@/components/ui/primitives";
import { ChatHeader } from "./ChatHeader";
import { ChatInput, EVERYONE } from "./ChatInput";
import { MessageBubble } from "./MessageBubble";
import { ThinkingIndicator } from "./ThinkingIndicator";
import { WhileAwayModal } from "./WhileAwayModal";

/**
 * The main group conversation. Sends one message to POST /api/chat and renders the
 * streamed turn (thinking → text deltas → saved message) for each responding character.
 */
export function ChatRoom({ world, cast, initialMessages }: { world: World; cast: CharacterWithBond[]; initialMessages: ChatMessage[] }) {
  const router = useRouter();
  const [messages, setMessages] = useState<ChatMessage[]>(initialMessages);
  const [thinkingId, setThinkingId] = useState<string | null>(null);
  const [streaming, setStreaming] = useState<{ characterId: string; text: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [notes, setNotes] = useState<string[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [addressedTo, setAddressedTo] = useState<string>(EVERYONE);
  const [away, setAway] = useState<{ events: WorldEvent[]; variant: "away" | "passed" } | null>(null);
  const scroller = useRef<HTMLDivElement>(null);
  const checkedIn = useRef(false);
  const busyRef = useRef(false);

  const byId = useCallback((id?: string | null) => cast.find((c) => c.id === id), [cast]);

  // Server is the source of truth: take fresh messages after router.refresh(), unless mid-turn.
  useEffect(() => {
    if (!busyRef.current) setMessages(initialMessages);
  }, [initialMessages]);

  useLayoutEffect(() => {
    const el = scroller.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, []);
  useEffect(() => {
    scroller.current?.scrollTo({ top: scroller.current.scrollHeight, behavior: "smooth" });
  }, [messages, thinkingId, streaming?.text, notes]);

  // "While you were away" — once per visit.
  useEffect(() => {
    if (checkedIn.current) return;
    checkedIn.current = true;
    checkInAction(world.id)
      .then(({ events }) => {
        if (events.length) {
          setAway({ events, variant: "away" });
          router.refresh();
        }
      })
      .catch(() => {});
  }, [world.id, router]);

  const closeAway = () => {
    setAway(null);
    markSeenAction(world.id).catch(() => {});
  };

  const passTime = async (hours: number) => {
    setBusy(true);
    busyRef.current = true;
    setNotes([]);
    setError(null);
    const res = await passTimeAction(world.id, hours).catch(() => ({ events: [] as WorldEvent[], error: "Time didn't want to move just now." }));
    busyRef.current = false;
    setBusy(false);
    if (res.error) setError(res.error);
    else setAway({ events: res.events, variant: "passed" });
    router.refresh();
  };

  const send = async (text: string) => {
    setBusy(true);
    busyRef.current = true;
    setError(null);
    setNotes([]);
    const tempId = `temp-${Date.now()}`;
    setMessages((m) => [...m, { id: tempId, kind: "user", characterId: null, content: text, worldTime: world.worldTime, createdAt: new Date().toISOString() }]);

    const finish = () => {
      busyRef.current = false;
      setBusy(false);
      setThinkingId(null);
      setStreaming(null);
    };

    try {
      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ worldId: world.id, content: text, addressedTo }),
      });
      if (!res.ok || !res.body) {
        const j = await res.json().catch(() => ({}));
        throw new Error((j as { error?: string }).error ?? "The message couldn't be sent.");
      }

      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let buf = "";
      for (;;) {
        const { value, done } = await reader.read();
        if (done) break;
        buf += decoder.decode(value, { stream: true });
        let nl: number;
        while ((nl = buf.indexOf("\n")) >= 0) {
          const line = buf.slice(0, nl);
          buf = buf.slice(nl + 1);
          if (!line.trim()) continue;
          const ev = JSON.parse(line) as TurnEvent;
          switch (ev.type) {
            case "user":
              setMessages((m) => m.map((x) => (x.id === tempId ? ev.message : x)));
              break;
            case "thinking":
              setThinkingId(ev.characterId);
              setStreaming(null);
              break;
            case "delta":
              setThinkingId(null);
              setStreaming((s) => ({ characterId: ev.characterId, text: (s?.characterId === ev.characterId ? s.text : "") + ev.text }));
              break;
            case "message":
              setStreaming(null);
              setMessages((m) => [...m, ev.message]);
              break;
            case "replies_done":
              finish();
              router.refresh();
              break;
            case "notes":
              setNotes(ev.notes);
              router.refresh();
              break;
            case "error":
              setError(ev.message);
              break;
          }
        }
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : "The message couldn't be sent.");
    } finally {
      finish();
    }
  };

  const streamingAuthor = byId(streaming?.characterId);
  const thinking = byId(thinkingId);
  const presentCount = cast.filter((c) => c.isPresent).length;

  return (
    <>
      <ChatHeader
        world={world}
        cast={cast}
        activeId={thinkingId ?? streaming?.characterId}
        busy={busy}
        onPassTime={passTime}
        onClear={async () => {
          await clearChatAction(world.id);
          setMessages([]);
          setNotes([]);
        }}
      />

      <div ref={scroller} className="scroll-soft min-h-0 flex-1 overflow-y-auto px-4 sm:px-8">
        <div className="mx-auto max-w-3xl pt-2 pb-6">
          {messages.length === 0 && !busy && (
            <div className="flex animate-fade-up flex-col items-center py-16 text-center">
              {cast.length === 0 ? (
                <>
                  <p className="font-display text-2xl text-ink">It’s a little quiet here.</p>
                  <p className="mt-2 max-w-sm text-ink-soft">No one lives in {world.name} yet. Invite your first character and the room will come alive.</p>
                  <Link href={`/worlds/${world.id}/characters/new`} className={buttonClasses("primary", "md", "mt-6")}>
                    <UserRoundPlus className="h-4 w-4" /> Create a character
                  </Link>
                </>
              ) : (
                <>
                  <p className="font-display text-2xl text-ink">The room is listening.</p>
                  <p className="mt-2 max-w-sm text-ink-soft">
                    {presentCount ? "Say hello — whoever feels like it will answer." : "Everyone is out right now. Let some time pass, or bring someone home from their profile."}
                  </p>
                </>
              )}
            </div>
          )}

          {messages.map((m, i) => {
            const prev = messages[i - 1];
            const continued = !!prev && prev.kind === m.kind && m.kind !== "ambient" && prev.characterId === m.characterId;
            return <MessageBubble key={m.id} message={m} author={byId(m.characterId)} continued={continued} />;
          })}

          {streaming && streamingAuthor && (
            <MessageBubble
              streaming
              message={{ kind: "character", content: stripName(streaming.text, streamingAuthor.name), worldTime: world.worldTime }}
              author={streamingAuthor}
              continued={messages[messages.length - 1]?.characterId === streaming.characterId}
            />
          )}
          {thinking && <ThinkingIndicator who={thinking} />}

          {notes.map((n) => (
            <p key={n} className="mt-4 flex animate-fade-in items-center justify-center gap-1.5 text-center text-[13px] font-semibold text-ink-faint">
              <Sparkles className="h-3.5 w-3.5 text-peach-ink" /> {n}
            </p>
          ))}
          {error && (
            <p role="alert" className="mx-auto mt-5 max-w-md animate-fade-in rounded-2xl bg-rose-soft px-4 py-3 text-center text-sm font-semibold text-rose-ink">
              {error}
            </p>
          )}
        </div>
      </div>

      <ChatInput
        cast={cast}
        busy={busy}
        addressedTo={addressedTo}
        onAddress={setAddressedTo}
        onSend={send}
        disabledReason={cast.length === 0 ? "Invite a character to start talking…" : undefined}
      />

      <WhileAwayModal open={!!away} events={away?.events ?? []} variant={away?.variant ?? "away"} worldId={world.id} onClose={closeAway} />
    </>
  );
}

/** Models sometimes start with "Alice:" — hide it while streaming (the server cleans the saved text). */
function stripName(text: string, name: string) {
  const esc = name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  return text.replace(new RegExp(`^\\s*\\**${esc}\\**\\s*:\\s*`, "i"), "");
}
