"use client";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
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
  const close = (next: boolean) => {
    if (next) {
      onOpenChange(true);
      return;
    }
    onOpenChange(false);
  };
  return (
    <Dialog open={open} onOpenChange={close}>
      <DialogContent className="max-h-[92dvh] max-w-3xl overflow-y-auto p-5 sm:p-8">
        <DialogHeader>
          <DialogTitle className="text-xl font-semibold">
            Capture a discovery
          </DialogTitle>
        </DialogHeader>

        <CaptureForm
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
