import { getSession } from "@/lib/auth";
import { runTurn, type TurnEvent } from "@/lib/chat/turn";
import { eq, selectOne } from "@/lib/database/store";
import { usageRows } from "@/lib/database/repo/content";

export const maxDuration = 120;

/**
 * POST /api/chat  { worldId, content, addressedTo? }
 * Streams the turn back as NDJSON (one TurnEvent per line).
 * Auth + ownership are checked here and again inside the repo layer (and by RLS in Supabase mode).
 */
export async function POST(request: Request) {
  const session = await getSession();
  if (!session) return Response.json({ error: "Please sign in again." }, { status: 401 });

  let body: { worldId?: unknown; content?: unknown; addressedTo?: unknown };
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: "Invalid request." }, { status: 400 });
  }
  const worldId = typeof body.worldId === "string" ? body.worldId : "";
  const content = typeof body.content === "string" ? body.content.trim().slice(0, 2000) : "";
  const addressedTo = typeof body.addressedTo === "string" ? body.addressedTo : undefined;
  if (!worldId || !content) return Response.json({ error: "Say something first." }, { status: 400 });

  const world = /^[0-9a-f-]{36}$/i.test(worldId) ? await selectOne(session.store, "worlds", [eq("id", worldId)]) : undefined;
  if (!world || world.owner_id !== session.userId) return Response.json({ error: "This world couldn't be found." }, { status: 404 });

  // Optional per-person daily cap (protects your API key when sharing the app).
  const limit = Number(process.env.AI_DAILY_REPLY_LIMIT || 0);
  if (limit > 0) {
    const start = new Date();
    start.setUTCHours(0, 0, 0, 0);
    const today = (await usageRows(session, start.toISOString())).filter((u) => u.purpose === "reply").length;
    if (today >= limit) {
      return Response.json({ error: "Everyone’s a little talked out for today. Come back tomorrow!" }, { status: 429 });
    }
  }

  const encoder = new TextEncoder();
  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      const send = (e: TurnEvent) => {
        try {
          controller.enqueue(encoder.encode(JSON.stringify(e) + "\n"));
        } catch {
          /* client went away */
        }
      };
      try {
        await runTurn(session, { worldId, content, addressedTo }, send);
      } catch (e) {
        console.error(e);
        send({ type: "error", message: "Something went wrong. Please try again." });
        send({ type: "done" });
      } finally {
        controller.close();
      }
    },
  });

  return new Response(stream, {
    headers: { "Content-Type": "application/x-ndjson; charset=utf-8", "Cache-Control": "no-store", "X-Accel-Buffering": "no" },
  });
}
