"use client";

/*
 * Right-click menu on a feature-details card.
 * Feature attributes can rename or delete. Title and description show the same rows disabled.
 */

import { PopupMenu, PopupMenuItem } from "@/app/components/popup/popup-menu";

export function AttributeOptionsMenu({
  x,
  y,
  locked,
  onRename,
  onDelete,
  onClose,
}: {
  x: number;
  y: number;
  locked: boolean;
  onRename: () => void;
  onDelete: () => void;
  onClose: () => void;
}) {
  return (
    <PopupMenu x={x} y={y} ariaLabel="Attribute options" onClose={onClose}>
      <PopupMenuItem
        disabled={locked}
        onClick={() => {
          onRename();
          onClose();
        }}
      >
        Rename
      </PopupMenuItem>
      <PopupMenuItem
        disabled={locked}
        onClick={() => {
          onDelete();
          onClose();
        }}
      >
        Delete
      </PopupMenuItem>
    </PopupMenu>
  );
}
