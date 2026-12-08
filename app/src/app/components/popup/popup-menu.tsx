"use client";

/*
 * Fixed context menu built on PopupContainer.
 * Portals onto document.body, clamps to the viewport, and closes on an outside press, Escape, resize, or scroll.
 */

import { useEffect, useRef, type ComponentProps, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { PopupContainer, popupRowClassName } from "@/app/components/popup/popup";

const menuWidth = 192;
const menuMargin = 8;
const menuClampPad = menuWidth + menuMargin;

export function PopupMenu({
  x,
  y,
  ariaLabel,
  onClose,
  children,
  className = "fixed z-50 w-48",
}: {
  x: number;
  y: number;
  ariaLabel: string;
  onClose: () => void;
  children: ReactNode;
  className?: string;
}) {
  const root = useRef<HTMLDivElement>(null);
  const onCloseRef = useRef(onClose);
  const unmounted = useRef(false);
  onCloseRef.current = onClose;

  // Declared first so its cleanup runs before the menu effect restores focus.
  useEffect(() => {
    unmounted.current = false;
    return () => {
      unmounted.current = true;
    };
  }, []);

  useEffect(() => {
    const previous = document.activeElement;
    const menu = root.current;
    menu?.querySelector<HTMLButtonElement>("button:not([disabled])")?.focus()
      ?? menu?.querySelector<HTMLButtonElement>("button")?.focus();
    const dismiss = (event: PointerEvent) => {
      if (!root.current?.contains(event.target as Node)) onCloseRef.current();
    };
    const escape = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        onCloseRef.current();
      }
    };
    const close = () => onCloseRef.current();
    document.addEventListener("pointerdown", dismiss);
    document.addEventListener("keydown", escape);
    window.addEventListener("resize", close);
    window.addEventListener("scroll", close, true);
    return () => {
      document.removeEventListener("pointerdown", dismiss);
      document.removeEventListener("keydown", escape);
      window.removeEventListener("resize", close);
      window.removeEventListener("scroll", close, true);
      // A new position is the same menu. Restoring here would steal the card just focused.
      if (!unmounted.current) return;
      restoreMenuFocus(previous, menu);
    };
  }, [x, y]);

  return createPortal(
    <PopupContainer
      ref={root}
      role="menu"
      aria-label={ariaLabel}
      style={{
        left: Math.max(menuMargin, Math.min(x, window.innerWidth - menuClampPad)),
        top: Math.max(menuMargin, Math.min(y, window.innerHeight - 88)),
      }}
      className={className}
      onContextMenu={(event) => event.preventDefault()}
    >
      {children}
    </PopupContainer>,
    document.body,
  );
}

// Give focus back to the attribute that opened the menu.
// Leave focus alone when the user already moved to another control.
function restoreMenuFocus(previous: Element | null, menu: HTMLElement | null) {
  if (!(previous instanceof HTMLElement) || !previous.isConnected) return;
  const active = document.activeElement;
  if (active === previous) return;
  if (
    active instanceof HTMLElement &&
    active !== document.body &&
    active !== document.documentElement &&
    !menu?.contains(active)
  ) {
    return;
  }
  previous.focus({ preventScroll: true });
}

export function PopupMenuItem({
  disabled,
  className = "",
  ...props
}: ComponentProps<"button">) {
  return (
    <button
      type="button"
      role="menuitem"
      disabled={disabled}
      className={`${popupRowClassName} disabled:opacity-50 ${className}`}
      {...props}
    />
  );
}
