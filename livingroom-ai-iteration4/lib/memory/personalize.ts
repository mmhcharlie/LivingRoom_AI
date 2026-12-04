/**
 * Memories are written from the character's first-person point of view and refer
 * to the user with a token, so renaming yourself never leaves stale names behind:
 *
 *   stored:   "{{user}} helped me prepare for my presentation."
 *   prompt:   "Caiyue helped me prepare for my presentation."
 *   UI:       “You helped me prepare for my presentation.”   (the character talking to you)
 */
export const USER_TOKEN = "{{user}}";

export function forPrompt(text: string, userName: string): string {
  return text.replaceAll(USER_TOKEN, userName);
}

export function forDisplay(text: string): string {
  return text
    .replace(/(^|[.!?]\s+|["“]\s*)\{\{user\}\}/g, (_m, p: string) => `${p}You`)
    .replaceAll(USER_TOKEN, "you")
    .replace(/\byou's\b/g, "your")
    .replace(/\bYou's\b/g, "Your");
}
