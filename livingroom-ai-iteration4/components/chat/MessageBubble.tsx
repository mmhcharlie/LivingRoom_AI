import type { Character, ChatMessage } from "@/types";
import { Avatar } from "@/components/ui/Avatar";
import { accentClasses } from "@/lib/theme/accents";
import { timeLabel } from "@/lib/worldtime";
import { cn } from "@/lib/cn";

/** Render *actions* in soft italics; everything else as plain text. */
function Rich({ text }: { text: string }) {
  const parts = text.split(/(\*[^*\n]+\*)/g);
  return (
    <>
      {parts.map((p, i) =>
        /^\*[^*]+\*$/.test(p) ? (
          <em key={i} className="text-ink-soft">
            {p.slice(1, -1)}
          </em>
        ) : (
          <span key={i}>{p}</span>
        ),
      )}
    </>
  );
}

/**
 * One message. `continued` = same author as the previous message, so the
 * avatar and name are hidden and spacing tightens (reads like one thought).
 */
export function MessageBubble({
  message,
  author,
  continued,
  streaming,
}: {
  message: Pick<ChatMessage, "kind" | "content" | "worldTime">;
  author?: Character;
  continued?: boolean;
  streaming?: boolean;
}) {
  if (message.kind === "ambient") {
    return (
      <div className="flex animate-fade-in items-center gap-4 py-3">
        <span className="h-px flex-1 bg-line" />
        <p className="max-w-[80%] text-center font-display text-[14px] text-ink-faint italic">{message.content}</p>
        <span className="h-px flex-1 bg-line" />
      </div>
    );
  }

  if (message.kind === "user") {
    return (
      <div className={cn("flex animate-fade-up justify-end", continued ? "mt-1" : "mt-5")}>
        <div className="flex max-w-[min(32rem,82%)] flex-col items-end">
          {!continued && (
            <p className="mr-1.5 mb-1 text-[13px] font-bold text-ink-soft">
              You <span className="ml-1 font-semibold text-ink-faint">{timeLabel(message.worldTime)}</span>
            </p>
          )}
          <p className="rounded-(--radius-bubble) rounded-tr-md bg-bubble-user px-4.5 py-3 text-[15.5px] leading-relaxed break-words whitespace-pre-wrap text-ink">
            {message.content}
          </p>
        </div>
      </div>
    );
  }

  if (!author) return null;
  const a = accentClasses[author.accent];

  return (
    <div className={cn("flex items-start gap-3", !streaming && "animate-fade-up", continued ? "mt-1" : "mt-5")}>
      <div className="w-10 shrink-0">
        {!continued && <Avatar name={author.name} accent={author.accent} preset={author.avatarPreset} src={author.avatarUrl} size="md" />}
      </div>
      <div className="flex max-w-[min(34rem,82%)] flex-col items-start">
        {!continued && (
          <p className="mb-1 ml-1.5 text-[13px] font-bold">
            <span className={a.ink}>{author.name}</span>
            {!streaming && <span className="ml-2 font-semibold text-ink-faint">{timeLabel(message.worldTime)}</span>}
          </p>
        )}
        <p
          className={cn(
            "rounded-(--radius-bubble) px-4.5 py-3 text-[15.5px] leading-relaxed break-words whitespace-pre-wrap text-ink",
            !continued && "rounded-tl-md",
            a.soft,
          )}
        >
          <Rich text={message.content} />
          {streaming && <span className={cn("ml-0.5 inline-block h-4 w-1.5 animate-pulse rounded-full align-middle opacity-60", a.dot)} />}
        </p>
      </div>
    </div>
  );
}
