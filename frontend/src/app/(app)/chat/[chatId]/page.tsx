import type { Metadata } from 'next';
import { Suspense } from 'react';
import { PAGE_TITLES } from '@/constants';
import { ChatPage } from '@/views/ChatPage';

export const metadata: Metadata = { title: PAGE_TITLES.chat };

type ChatRouteParams = PageProps<'/chat/[chatId]'>['params'];

export default function Page({ params }: PageProps<'/chat/[chatId]'>) {
  // params is runtime data: resolve it inside Suspense so the shell stays static.
  return (
    <Suspense>
      <ChatRoute params={params} />
    </Suspense>
  );
}

async function ChatRoute({ params }: { params: ChatRouteParams }) {
  const { chatId } = await params;
  // key: a fresh component (and stream state) per chat.
  return <ChatPage key={chatId} chatId={chatId} />;
}
