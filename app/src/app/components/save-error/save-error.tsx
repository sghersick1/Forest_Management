"use client";

/*
 * Small notice for a background save that failed.
 * The screen keeps the edit. A refresh shows what the server kept.
 */

import { useCallback, useState } from "react";
import { PopupContainer } from "@/app/components/popup/popup";

const saveErrorMessage = "Could not save your last change. Refresh to see what was saved.";

// Tracks whether a save failed. The report function keeps one identity, so it can be passed to a write queue.
export function useSaveError() {
  const [failed, setFailed] = useState(false);
  const reportSaveError = useCallback(() => setFailed(true), []);
  const dismissSaveError = useCallback(() => setFailed(false), []);
  return { saveFailed: failed, reportSaveError, dismissSaveError };
}

export function SaveErrorNotice({
  failed,
  onDismiss,
}: {
  failed: boolean;
  onDismiss: () => void;
}) {
  if (!failed) return null;
  return (
    <PopupContainer
      role="alert"
      data-testid="save-error"
      className="fixed top-14 left-1/2 z-50 flex max-w-[80vw] -translate-x-1/2 items-center gap-2 py-1 pl-3"
    >
      <p className="template-body-small min-w-0 text-text-primary">{saveErrorMessage}</p>
      <button
        type="button"
        aria-label="Dismiss save error"
        onClick={onDismiss}
        className="flex size-6 shrink-0 cursor-pointer items-center justify-center rounded-[5px] text-text-tertiary hover:bg-surface-translucent-placeholder-2 hover:text-text-primary focus-visible:outline-2 focus-visible:outline-border-selected"
      >
        <span
          aria-hidden="true"
          className="size-3.5 bg-current mask-[url(/icons/map/action-close.svg)] mask-center mask-no-repeat mask-size-contain"
        />
      </button>
    </PopupContainer>
  );
}
