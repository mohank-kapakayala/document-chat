import type { Metadata } from 'next';
import { PAGE_TITLES } from '@/constants';
import { DocumentsPage } from '@/views/DocumentsPage';

export const metadata: Metadata = { title: PAGE_TITLES.documents };

export default function Page() {
  return (
    <div className="flex-1 overflow-y-auto">
      <DocumentsPage />
    </div>
  );
}
