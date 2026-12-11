// Hand-off for the first question of a new chat: /chat creates the chat, stores
// the question here, then navigates to /chat/[id], which sends it on mount.
// Kept in memory only (never in the URL or storage).
const pendingFirstMessages = new Map<string, string>();

export const pendingFirstMessage = {
  set: (chatId: string, content: string) => {
    pendingFirstMessages.set(chatId, content);
  },
  // Returns the question once, then forgets it.
  take: (chatId: string): string | undefined => {
    const content = pendingFirstMessages.get(chatId);
    pendingFirstMessages.delete(chatId);
    return content;
  },
};
