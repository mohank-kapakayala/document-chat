'use client';

import { Button } from '@/components/ui/Button';
import { Dialog, DialogContent } from '@/components/ui/Dialog';
import { VERSION_CONFLICT_CHOICE, VERSION_CONFLICT_LABELS } from '@/constants';
import type { VersionConflict } from '@/types/document';
import { getNextVersionNumber } from '@/utils/documents';

interface VersionConflictDialogProps {
  conflict: VersionConflict | null;
}

// Asks whether a same-named upload is a new version or a separate document.
export function VersionConflictDialog({ conflict }: VersionConflictDialogProps) {
  if (!conflict) return null;

  const { existing, resolve } = conflict;
  const nextVersion = getNextVersionNumber(existing);

  return (
    <Dialog open onOpenChange={(open) => !open && resolve(VERSION_CONFLICT_CHOICE.CANCEL)}>
      <DialogContent
        title={VERSION_CONFLICT_LABELS.title(existing.name)}
        description={VERSION_CONFLICT_LABELS.description(nextVersion)}
      >
        <div className="flex flex-col gap-2 sm:flex-row-reverse">
          <Button
            data-testid="version-conflict-new-version-btn"
            onClick={() => resolve(VERSION_CONFLICT_CHOICE.NEW_VERSION)}
          >
            {VERSION_CONFLICT_LABELS.uploadAsVersion(nextVersion)}
          </Button>
          <Button
            variant="secondary"
            data-testid="version-conflict-separate-btn"
            onClick={() => resolve(VERSION_CONFLICT_CHOICE.SEPARATE)}
          >
            {VERSION_CONFLICT_LABELS.keepSeparate}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
