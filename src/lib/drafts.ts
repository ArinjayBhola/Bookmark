// Drafts stay in the current browser tab; they are never sent to the server.
export function readDraft<T>(key: string): T | null {
  if (typeof window === "undefined") return null;
  try {
    return JSON.parse(sessionStorage.getItem(key) || "null") as T | null;
  } catch {
    return null;
  }
}
export function saveDraft(key: string, value: unknown) {
  try {
    sessionStorage.setItem(key, JSON.stringify(value));
  } catch {
    /* Closing is still protected by the in-app confirmation. */
  }
}
export function clearDraft(key: string) {
  try {
    sessionStorage.removeItem(key);
  } catch {
    /* Storage can be unavailable. */
  }
}
export const captureDraftKey = (id?: string) =>
  `terrain:capture:${id || "new"}`;
export const journalDraftKey = (id: string) => `terrain:journal:${id}`;
