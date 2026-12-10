import type { Metadata } from "next";
import { Suspense } from "react";
import { DocumentDetailView } from "@/features/documents/document-detail-view";

export const metadata: Metadata = { title: "Document" };

export default function DocumentPage({ params }: PageProps<"/documents/[id]">) {
  return (
    <div className="flex-1 overflow-y-auto">
      <Suspense>
        <DocumentRoute params={params} />
      </Suspense>
    </div>
  );
}

async function DocumentRoute({ params }: { params: PageProps<"/documents/[id]">["params"] }) {
  const { id } = await params;
  return <DocumentDetailView key={id} id={id} />;
}
