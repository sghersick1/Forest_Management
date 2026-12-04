import { useLayoutEffect, type RefObject } from "react";

export function useAnchoredMenu(
  triggerRef: RefObject<HTMLButtonElement | null>,
  menuRef: RefObject<HTMLDivElement | null>,
  align: "left" | "right",
) {
  useLayoutEffect(() => {
    const menu = menuRef.current;
    const trigger = triggerRef.current;
    if (!menu || !trigger) return;
    const place = () => placeMenu(trigger, menu, align);
    place();
    window.addEventListener("resize", place);
    window.addEventListener("scroll", place, true);
    return () => {
      window.removeEventListener("resize", place);
      window.removeEventListener("scroll", place, true);
    };
  }, [align, menuRef, triggerRef]);
}

function placeMenu(trigger: HTMLElement, menu: HTMLElement, align: "left" | "right") {
  const rect = trigger.getBoundingClientRect();
  const width = menu.offsetWidth;
  const height = menu.offsetHeight;
  const margin = 8;
  const gap = 6;
  // List rows anchor right. The details label anchors left under the trigger.
  let left = align === "left" ? rect.left : rect.right - width;
  left = Math.min(Math.max(margin, left), window.innerWidth - width - margin);
  let top = rect.bottom + gap;
  let originY = "top";
  if (top + height > window.innerHeight - margin && rect.top - gap - height > margin) {
    top = rect.top - gap - height;
    originY = "bottom";
  }
  menu.style.left = `${Math.round(left)}px`;
  menu.style.top = `${Math.round(top)}px`;
  menu.style.transformOrigin = `${originY} ${align}`;
}

