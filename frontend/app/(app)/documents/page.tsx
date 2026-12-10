import type { Metadata } from "next";
import { DocumentsView } from "@/features/documents/documents-view";

export const metadata: Metadata = { title: "Documents" };

export default function DocumentsPage() {
  return (
    <div className="flex-1 overflow-y-auto">
      <DocumentsView />
    </div>
  );
}
