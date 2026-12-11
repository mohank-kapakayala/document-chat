import type { Metadata } from 'next';
import { Suspense } from 'react';
import { PAGE_TITLES } from '@/constants';
import { DocumentDetailPage } from '@/views/DocumentDetailPage';

export const metadata: Metadata = { title: PAGE_TITLES.document };

type DocumentRouteParams = PageProps<'/documents/[id]'>['params'];

export default function Page({ params }: PageProps<'/documents/[id]'>) {
  return (
    <div className="flex-1 overflow-y-auto">
      <Suspense>
        <DocumentRoute params={params} />
      </Suspense>
    </div>
  );
}

async function DocumentRoute({ params }: { params: DocumentRouteParams }) {
  const { id } = await params;
  return <DocumentDetailPage key={id} id={id} />;
}
