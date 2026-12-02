/*
 * Shared popup chrome. Rules live in docs/popup-style-guidelines.md.
 */

import type { ComponentProps } from "react";

export const popupClassName =
  "rounded-[12px] border-[0.75px] border-border-map bg-surface-canvas p-1.5 shadow-lg";

export const popupRowClassName =
  "template-body-small w-full cursor-pointer rounded-[5px] px-2 py-1.5 text-left text-text-primary hover:bg-surface-translucent-placeholder-2 focus-visible:outline-2 focus-visible:outline-border-selected";

// Pass positioning, width, and overflow through className. Do not pass padding, radius, border, or shadow.
export function PopupContainer({ className = "", ...props }: ComponentProps<"div">) {
  return <div {...props} className={`${popupClassName} ${className}`} />;
}

// Full-width rule inside a PopupContainer. The negative margin cancels the container's p-1.5.
export function PopupDivider() {
  return <div aria-hidden="true" className="-mx-1.5 my-1.5 border-t-[0.75px] border-border-map" />;
}
