/** Structured hints passed to the offline demo provider (ignored by real models). */

export interface DemoReplyContext {
  /** Lowercased character name — lets the sample trio use hand-written lines. */
  characterKey: string;
  mood: string;
  message: string;
  respondingToName?: string;
}

export interface DemoExtractContext {
  userName: string;
  userText: string;
  present: string[];
  addressed: string[];
  /** Facts that could come out in this turn (not yet known by everyone in the room). */
  candidateFacts?: { id: string; content: string }[];
}

export interface DemoEventContext {
  hours: number;
  characters: string[];
}
