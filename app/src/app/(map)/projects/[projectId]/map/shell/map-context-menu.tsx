"use client";

/*
 * Right-click and overflow menu for one feature or one action.
 * Reads MapMenu from map state, portals onto document.body, and closes on an outside press, Escape, resize, or scroll.
 * Delete is the only item. Action delete waits on the server. Feature delete is queued and does not report failure here.
 */

import { useEffect, useState } from "react";
import { PopupMenu, PopupMenuItem } from "@/app/components/popup/popup-menu";
import { useMap } from "../shared/map-context";

export function MapContextMenu() {
  const { contextMenu, setContextMenu, deleteAction, deleteFeature, canEdit } = useMap();
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState(false);

  useEffect(() => {
    setError(false);
    setDeleting(false);
  }, [contextMenu]);

  if (!contextMenu || !canEdit) return null;
  return (
    <PopupMenu
      x={contextMenu.x}
      y={contextMenu.y}
      ariaLabel={contextMenu.kind === "feature" ? "Feature options" : "Action options"}
      onClose={() => setContextMenu(null)}
    >
      <PopupMenuItem
        disabled={deleting}
        onClick={async () => {
          setDeleting(true);
          setError(false);
          try {
            if (contextMenu.kind === "action") await deleteAction(contextMenu.id);
            else deleteFeature(contextMenu.id);
            setContextMenu(null);
          } catch {
            setError(true);
            setDeleting(false);
          }
        }}
      >
        {deleting ? "Deleting…" : "Delete"}
      </PopupMenuItem>
      {error ? <p role="alert" className="template-body-small px-2 py-1.5 text-text-tertiary">Could not delete. Try again.</p> : null}
    </PopupMenu>
  );
}
