"use client";

import { Button } from "@/components/ui/button";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import type { VersionConflict } from "./use-upload-queue";

export function VersionConflictDialog({ conflict }: { conflict: VersionConflict | null }) {
  if (!conflict) return null;
  const { existing, resolve } = conflict;
  const nextVersion = Math.max(...existing.versions.map((v) => v.versionNumber)) + 1;

  return (
    <Dialog open onOpenChange={(open) => !open && resolve("cancel")}>
      <DialogContent
        title={`“${existing.name}” already exists`}
        description={`Is this a newer version of the same document? If so, answers will switch to v${nextVersion} as soon as it finishes processing. v${nextVersion - 1} keeps answering until then.`}
      >
        <div className="flex flex-col gap-2 sm:flex-row-reverse">
          <Button onClick={() => resolve("new-version")}>Upload as v{nextVersion}</Button>
          <Button variant="secondary" onClick={() => resolve("separate")}>
            Keep as separate document
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
