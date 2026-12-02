"use client";

import { AlertTriangle } from "lucide-react";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

interface ConfirmDeactivateDialogProps {
  employeeName: string;
  submitting: boolean;
  onCancel: () => void;
  onConfirm: () => void;
}

export default function ConfirmDeactivateDialog({
  employeeName,
  submitting,
  onCancel,
  onConfirm,
}: ConfirmDeactivateDialogProps) {
  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open && !submitting) onCancel();
      }}
    >
      <DialogContent className="max-w-md" showCloseButton={false}>
        <DialogHeader className="space-y-3">
          <span className="grid size-10 place-items-center rounded-full bg-amber-50 text-amber-700">
            <AlertTriangle className="size-5" aria-hidden="true" />
          </span>
          <div className="space-y-2">
            <DialogTitle>Deactivate {employeeName}?</DialogTitle>
            <DialogDescription>
              This employee will be hidden from active records. Existing payroll
              history will remain unchanged.
            </DialogDescription>
          </div>
        </DialogHeader>
        <DialogFooter className="flex-col-reverse gap-2 sm:flex-row">
          <Button
            variant="outline"
            type="button"
            onClick={onCancel}
            disabled={submitting}
          >
            Keep employee
          </Button>
          <Button
            variant="destructive"
            type="button"
            onClick={onConfirm}
            disabled={submitting}
          >
            {submitting ? "Deactivating…" : "Deactivate employee"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
