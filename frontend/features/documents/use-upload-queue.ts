"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { ApiError } from "@/lib/errors";
import { UPLOAD_LIMITS, type DocumentItem } from "@/lib/contracts";
import { formatBytes } from "@/lib/utils";
import { useUploadDocument } from "./queries";

export interface UploadItem {
  key: string;
  name: string;
  size: number;
  progress: number;
  state: "uploading" | "error";
  error?: string;
  abort: () => void;
}

export interface VersionConflict {
  file: File;
  existing: DocumentItem;
  resolve: (choice: "new-version" | "separate" | "cancel") => void;
}

const ACCEPTED_EXT = Object.values(UPLOAD_LIMITS.accept).flat();

/** UX-only pre-check. The server enforces the real limits. */
export function validateFile(file: File): string | null {
  const ext = file.name.slice(file.name.lastIndexOf(".")).toLowerCase();
  if (!ACCEPTED_EXT.includes(ext)) {
    return `${file.name}: unsupported type. Use ${ACCEPTED_EXT.join(", ")}.`;
  }
  if (file.size > UPLOAD_LIMITS.maxBytes) {
    return `${file.name}: ${formatBytes(file.size)} is over the ${formatBytes(UPLOAD_LIMITS.maxBytes)} limit.`;
  }
  if (file.size === 0) return `${file.name}: the file is empty.`;
  return null;
}

export function useUploadQueue(existingDocs: DocumentItem[]) {
  const upload = useUploadDocument();
  const [items, setItems] = useState<UploadItem[]>([]);
  const [conflict, setConflict] = useState<VersionConflict | null>(null);
  const docsRef = useRef(existingDocs);
  useEffect(() => {
    docsRef.current = existingDocs;
  }, [existingDocs]);

  const patch = (key: string, p: Partial<UploadItem>) =>
    setItems((prev) => prev.map((i) => (i.key === key ? { ...i, ...p } : i)));
  const remove = (key: string) => setItems((prev) => prev.filter((i) => i.key !== key));

  const askConflict = (file: File, existing: DocumentItem) =>
    new Promise<"new-version" | "separate" | "cancel">((resolve) =>
      setConflict({
        file,
        existing,
        resolve: (choice) => {
          setConflict(null);
          resolve(choice);
        },
      }),
    );

  const uploadOne = useCallback(
    async (file: File, documentId?: string) => {
      const key = crypto.randomUUID();
      const controller = new AbortController();
      setItems((prev) => [
        ...prev,
        {
          key,
          name: file.name,
          size: file.size,
          progress: 0,
          state: "uploading",
          abort: () => controller.abort(),
        },
      ]);
      try {
        const doc = await upload.mutateAsync({
          file,
          documentId,
          signal: controller.signal,
          onProgress: (f) => patch(key, { progress: Math.round(f * 100) }),
        });
        remove(key);
        toast.success(
          documentId
            ? `Uploaded v${doc.latestVersion.versionNumber} of ${doc.name}. The current version keeps answering until it's ready.`
            : `Uploaded ${doc.name}. Processing started.`,
        );
      } catch (err) {
        if (err instanceof DOMException && err.name === "AbortError") return remove(key);
        patch(key, {
          state: "error",
          error: err instanceof ApiError ? err.message : "Upload failed.",
        });
      }
    },
    [upload],
  );

  /** Files are handled one by one so each name conflict gets its own decision. */
  const addFiles = useCallback(
    async (files: File[], targetDocumentId?: string) => {
      for (const file of files) {
        const problem = validateFile(file);
        if (problem) {
          toast.error(problem);
          continue;
        }
        if (targetDocumentId) {
          await uploadOne(file, targetDocumentId);
          continue;
        }
        const existing = docsRef.current.find(
          (d) => d.name.toLowerCase() === file.name.toLowerCase(),
        );
        if (existing) {
          const choice = await askConflict(file, existing);
          if (choice === "cancel") continue;
          await uploadOne(file, choice === "new-version" ? existing.id : undefined);
        } else {
          void uploadOne(file);
        }
      }
    },
    [uploadOne],
  );

  return { items, addFiles, conflict, dismiss: remove };
}
