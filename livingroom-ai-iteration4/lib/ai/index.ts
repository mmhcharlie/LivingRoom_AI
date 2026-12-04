import "server-only";
import { aiEnv } from "@/lib/config";
import type { UserSettings } from "@/types";
import type { AIProvider } from "./types";
import { createOpenAICompatible } from "./openai-compatible";
import { createDemoProvider } from "./demo";

export type { AIProvider, AIMessage, GenerateRequest, GenerateResult } from "./types";

/**
 * Provider factory. Adding a provider = adding a case here.
 *  openai            → api.openai.com (key required)
 *  openai-compatible → any Chat Completions server via OPENAI_BASE_URL
 *  ollama            → local Ollama (/v1), no key
 *  demo              → offline rules (automatic when no key is configured)
 */
export function getProvider(): AIProvider {
  const env = aiEnv();
  switch (env.provider) {
    case "openai":
      return createOpenAICompatible({ id: "openai", label: "OpenAI", baseUrl: env.baseUrl, apiKey: env.apiKey, usesMaxCompletionTokens: true });
    case "openai-compatible":
      return createOpenAICompatible({ id: "openai-compatible", label: "OpenAI-compatible", baseUrl: env.baseUrl, apiKey: env.apiKey, usesMaxCompletionTokens: false });
    case "ollama":
      return createOpenAICompatible({ id: "ollama", label: "Ollama", baseUrl: env.baseUrl, apiKey: env.apiKey, usesMaxCompletionTokens: false });
    default:
      return createDemoProvider();
  }
}

/** Per-user model overrides (Settings) fall back to env defaults. */
export function modelsFor(settings: UserSettings) {
  const env = aiEnv();
  return {
    chat: settings.chatModel || env.chatModel,
    utility: settings.utilityModel || env.utilityModel,
  };
}

/** Estimated cost in USD — always an estimate; prices come from env (see .env.example). */
export function estimateCost(input: number, output: number): number {
  const env = aiEnv();
  return (input * env.priceInputPer1M + output * env.priceOutputPer1M) / 1_000_000;
}

/** Pull the first JSON object out of a model response (tolerates ```json fences and chatter). */
export function parseJsonObject<T>(text: string): T | null {
  const cleaned = text.replace(/```(?:json)?/gi, "");
  const start = cleaned.indexOf("{");
  const end = cleaned.lastIndexOf("}");
  if (start < 0 || end <= start) return null;
  try {
    return JSON.parse(cleaned.slice(start, end + 1)) as T;
  } catch {
    return null;
  }
}
