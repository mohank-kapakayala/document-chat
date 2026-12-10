import type { Metadata } from "next";
import { Suspense } from "react";
import { ChatView } from "@/features/chat/chat-view";

export const metadata: Metadata = { title: "Chat" };

export default function ChatPage({ params }: PageProps<"/chat/[chatId]">) {
  // params is runtime data: resolve it inside Suspense so the shell stays static.
  return (
    <Suspense>
      <ChatRoute params={params} />
    </Suspense>
  );
}

async function ChatRoute({ params }: { params: PageProps<"/chat/[chatId]">["params"] }) {
  const { chatId } = await params;
  // key: a fresh component (and stream state) per chat
  return <ChatView key={chatId} chatId={chatId} />;
}
