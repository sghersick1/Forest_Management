"use client";

/*
 * Right-click menu on an action resource card.
 */

import { PopupMenu, PopupMenuItem } from "@/app/components/popup/popup-menu";

export function ResourceOptionsMenu({
  x,
  y,
  onRename,
  onDelete,
  onClose,
}: {
  x: number;
  y: number;
  onRename: () => void;
  onDelete: () => void;
  onClose: () => void;
}) {
  return (
    <PopupMenu x={x} y={y} ariaLabel="Resource options" onClose={onClose}>
      <PopupMenuItem
        onClick={() => {
          onRename();
          onClose();
        }}
      >
        Rename
      </PopupMenuItem>
      <PopupMenuItem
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
