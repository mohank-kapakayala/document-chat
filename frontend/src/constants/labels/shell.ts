export const SHELL_LABELS = {
  checkingSession: 'Checking your session',
  mainNavigation: 'Main navigation',
  openNavigation: 'Open navigation',
  closeNavigation: 'Close navigation',
  newChat: 'New chat',
  documents: 'Documents',
  chats: 'Chats',
  noChats: 'No chats yet',
  chatActions: (title: string) => `Actions for chat ${title}`,
  deleteChat: 'Delete chat',
  deleteChatFailed: "Couldn't delete the chat.",
  signOut: 'Sign out',
} as const;
