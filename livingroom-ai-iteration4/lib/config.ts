/**
 * Environment configuration. Read on the server only — nothing secret is ever
 * sent to the browser (only NEXT_PUBLIC_* values are public by design).
 */

export const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
export const supabaseKey =
  process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? "";

/** Supabase mode when both URL and key are set to real values; otherwise local demo mode. */
export function isSupabaseEnabled(): boolean {
  return Boolean(supabaseUrl && supabaseKey && !supabaseUrl.includes("your-project"));
}

export type ProviderId = "openai" | "openai-compatible" | "ollama" | "demo";

export interface AIEnv {
  provider: ProviderId;
  apiKey: string;
  baseUrl: string;
  chatModel: string;
  utilityModel: string;
  priceInputPer1M: number;
  priceOutputPer1M: number;
}

const num = (v: string | undefined, d: number) => (v !== undefined && v !== "" && !Number.isNaN(Number(v)) ? Number(v) : d);

export function aiEnv(): AIEnv {
  const requested = (process.env.AI_PROVIDER || "openai") as ProviderId;
  const apiKey = process.env.OPENAI_API_KEY ?? "";
  const hasRealKey = apiKey.length > 0 && !apiKey.startsWith("sk-your");

  let provider: ProviderId = requested;
  // No key → offline demo provider. (Custom OpenAI-compatible servers such as LM Studio may be keyless.)
  const customBase = Boolean(process.env.OPENAI_BASE_URL) && !process.env.OPENAI_BASE_URL!.includes("api.openai.com");
  if (requested === "openai" && !hasRealKey) provider = "demo";
  if (requested === "openai-compatible" && !hasRealKey && !customBase) provider = "demo";
  if (!["openai", "openai-compatible", "ollama"].includes(requested)) provider = "demo";

  const defaultBase =
    provider === "ollama" ? "http://localhost:11434/v1" : "https://api.openai.com/v1";

  return {
    provider,
    apiKey: hasRealKey ? apiKey : "",
    baseUrl: (process.env.OPENAI_BASE_URL || defaultBase).replace(/\/+$/, ""),
    chatModel: process.env.AI_CHAT_MODEL || (provider === "ollama" ? "llama3.1" : "gpt-4o-mini"),
    utilityModel: process.env.AI_UTILITY_MODEL || process.env.AI_CHAT_MODEL || (provider === "ollama" ? "llama3.1" : "gpt-4o-mini"),
    priceInputPer1M: provider === "ollama" || provider === "demo" ? 0 : num(process.env.AI_PRICE_INPUT_PER_1M, 0.15),
    priceOutputPer1M: provider === "ollama" || provider === "demo" ? 0 : num(process.env.AI_PRICE_OUTPUT_PER_1M, 0.6),
  };
}
