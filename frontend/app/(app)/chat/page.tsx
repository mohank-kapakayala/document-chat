import type { Metadata } from "next";
import { Suspense } from "react";
import { NewChatView } from "@/features/chat/new-chat-view";

export const metadata: Metadata = { title: "New chat" };

export default function NewChatPage() {
  // Reads ?doc= and ?q= (runtime values), so it renders behind Suspense.
  return (
    <Suspense>
      <NewChatView />
    </Suspense>
  );
}
