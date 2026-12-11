import type { Metadata } from 'next';
import { Suspense } from 'react';
import { PAGE_TITLES } from '@/constants';
import { NewChatPage } from '@/views/NewChatPage';

export const metadata: Metadata = { title: PAGE_TITLES.newChat };

export default function Page() {
  // Reads ?doc= and ?q= (runtime values), so it renders behind Suspense.
  return (
    <Suspense>
      <NewChatPage />
    </Suspense>
  );
}
