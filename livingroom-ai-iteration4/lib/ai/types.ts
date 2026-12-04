export type AIRole = "system" | "user" | "assistant";

export interface AIMessage {
  role: AIRole;
  content: string;
}

export type AIPurpose = "reply" | "memory" | "event" | "other";

export interface GenerateRequest {
  model: string;
  messages: AIMessage[];
  temperature?: number;
  maxTokens?: number;
  /** Ask for a JSON object response. */
  json?: boolean;
  purpose: AIPurpose;
  /**
   * Structured context for the offline demo provider, so it can produce sensible
   * output without parsing prompts. Real providers ignore it.
   */
  demo?: unknown;
}

export interface GenerateResult {
  text: string;
  model: string;
  usage: { input: number; output: number };
}

export interface AIProvider {
  id: string;
  label: string;
  generate(req: GenerateRequest): Promise<GenerateResult>;
  /** Streams text deltas through `onDelta`, resolves with the full result. */
  stream(req: GenerateRequest, onDelta: (text: string) => void): Promise<GenerateResult>;
}

/** Rough token estimate when a provider doesn't report usage (≈4 chars/token). */
export const estimateTokens = (s: string) => Math.ceil(s.length / 4);
