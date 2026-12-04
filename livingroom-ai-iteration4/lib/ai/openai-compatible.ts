import "server-only";
import type { AIProvider, GenerateRequest, GenerateResult } from "./types";
import { estimateTokens } from "./types";

/**
 * Works with OpenAI and any OpenAI-compatible Chat Completions server
 * (Ollama's /v1, LM Studio, vLLM, OpenRouter…). Uses fetch — no SDK needed.
 * The API key is read from server env only and never leaves the server.
 */
/** Params a given model has rejected before — skip them next time instead of retrying every call. */
const rejected = new Map<string, Set<string>>();

export function createOpenAICompatible(opts: { id: string; label: string; baseUrl: string; apiKey: string; usesMaxCompletionTokens: boolean }): AIProvider {
  const headers: Record<string, string> = { "Content-Type": "application/json" };
  if (opts.apiKey) headers.Authorization = `Bearer ${opts.apiKey}`;

  const body = (req: GenerateRequest, stream: boolean, drop: Set<string>) => {
    const b: Record<string, unknown> = { model: req.model, messages: req.messages };
    if (req.temperature !== undefined && !drop.has("temperature")) b.temperature = req.temperature;
    if (req.maxTokens) b[opts.usesMaxCompletionTokens && !drop.has("max_completion_tokens") ? "max_completion_tokens" : "max_tokens"] = req.maxTokens;
    if (req.json && !drop.has("response_format")) b.response_format = { type: "json_object" };
    if (stream) {
      b.stream = true;
      if (!drop.has("stream_options")) b.stream_options = { include_usage: true };
    }
    return JSON.stringify(b);
  };

  /** Some models reject optional params (e.g. temperature). Retry without the one named in the error. */
  async function post(req: GenerateRequest, stream: boolean): Promise<Response> {
    const key = `${opts.baseUrl}|${req.model}`;
    const drop = new Set<string>(rejected.get(key) ?? []);
    for (let attempt = 0; attempt < 4; attempt++) {
      const res = await fetch(`${opts.baseUrl}/chat/completions`, {
        method: "POST",
        headers,
        body: body(req, stream, drop),
        signal: AbortSignal.timeout(90_000),
      });
      if (res.ok) return res;
      const text = await res.text();
      const param = ["temperature", "response_format", "stream_options", "max_completion_tokens"].find(
        (p) => text.includes(p) && !drop.has(p),
      );
      if (res.status === 400 && param) {
        drop.add(param);
        rejected.set(key, new Set(drop));
        continue;
      }
      throw new AIError(res.status, text);
    }
    throw new AIError(400, "Request rejected by provider");
  }

  return {
    id: opts.id,
    label: opts.label,

    async generate(req) {
      const res = await post(req, false);
      const data = (await res.json()) as {
        model?: string;
        choices?: { message?: { content?: string } }[];
        usage?: { prompt_tokens?: number; completion_tokens?: number };
      };
      const text = data.choices?.[0]?.message?.content ?? "";
      return {
        text,
        model: data.model ?? req.model,
        usage: {
          input: data.usage?.prompt_tokens ?? estimateTokens(req.messages.map((m) => m.content).join("\n")),
          output: data.usage?.completion_tokens ?? estimateTokens(text),
        },
      };
    },

    async stream(req, onDelta) {
      const res = await post(req, true);
      if (!res.body) throw new AIError(500, "No response body");
      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let buf = "";
      let text = "";
      let model = req.model;
      let usage: GenerateResult["usage"] | null = null;

      for (;;) {
        const { value, done } = await reader.read();
        if (done) break;
        buf += decoder.decode(value, { stream: true });
        let nl: number;
        while ((nl = buf.indexOf("\n")) >= 0) {
          const line = buf.slice(0, nl).trim();
          buf = buf.slice(nl + 1);
          if (!line.startsWith("data:")) continue;
          const payload = line.slice(5).trim();
          if (payload === "[DONE]") continue;
          try {
            const j = JSON.parse(payload) as {
              model?: string;
              choices?: { delta?: { content?: string } }[];
              usage?: { prompt_tokens?: number; completion_tokens?: number } | null;
            };
            if (j.model) model = j.model;
            const d = j.choices?.[0]?.delta?.content;
            if (d) {
              text += d;
              onDelta(d);
            }
            if (j.usage) usage = { input: j.usage.prompt_tokens ?? 0, output: j.usage.completion_tokens ?? 0 };
          } catch {
            /* partial or keep-alive line */
          }
        }
      }
      return {
        text,
        model,
        usage: usage ?? { input: estimateTokens(req.messages.map((m) => m.content).join("\n")), output: estimateTokens(text) },
      };
    },
  };
}

export class AIError extends Error {
  constructor(
    public status: number,
    public detail: string,
  ) {
    super(
      status === 401
        ? "The AI provider rejected the API key."
        : status === 429
          ? "The AI provider is rate-limiting requests (or the account is out of credit)."
          : status === 404
            ? "The configured model wasn't found on the provider."
            : `The AI provider returned an error (${status}).`,
    );
  }
}
