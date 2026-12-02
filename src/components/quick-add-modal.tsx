"use client";

import * as React from "react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { useConfirmation } from "@/components/confirmation-provider";
import { clearDraft, captureDraftKey } from "@/lib/drafts";
import { CaptureForm } from "./capture-form";

interface QuickAddModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSuccess?: (discovery: { id: string }) => void;
}

export function QuickAddModal({
  open,
  onOpenChange,
  onSuccess,
}: QuickAddModalProps) {
  const [dirty, setDirty] = React.useState(false);
  const ask = useConfirmation();
  const close = async (next: boolean) => {
    if (next) {
      onOpenChange(true);
      return;
    }
    if (
      dirty &&
      !(await ask({
        title: "Discard this discovery?",
        description:
          "Your unsaved details and attachment changes will be discarded.",
      }))
    )
      return;
    clearDraft(captureDraftKey());
    onOpenChange(false);
  };
  return (
    <Dialog open={open} onOpenChange={close}>
      <DialogContent className="left-auto right-0 top-0 h-dvh max-h-dvh w-full max-w-3xl translate-x-0 translate-y-0 overflow-y-auto rounded-none border-y-0 border-r-0 p-6 sm:p-10">
        <DialogHeader>
          <DialogTitle className="text-xl font-semibold">
            Capture a discovery
          </DialogTitle>
          <DialogDescription>
            Save coordinates, planning notes, references, and expedition media.
          </DialogDescription>
        </DialogHeader>

        <CaptureForm
          onDirtyChange={setDirty}
          onSuccess={(discovery) => {
            onOpenChange(false);
            onSuccess?.(discovery);
          }}
          onCancel={() => close(false)}
        />
      </DialogContent>
    </Dialog>
  );
}
