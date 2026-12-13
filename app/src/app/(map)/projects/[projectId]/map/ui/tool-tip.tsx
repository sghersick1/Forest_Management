"use client";

/*
 * Hover and focus description for a control: its name, plus an optional shortcut.
 * Use useToolTip for the state and render <ToolTip> inside the control.
 * The popup is a manual popover in the top layer, so scroll containers do not clip it
 * and it shows above modal dialogs.
 *
 *   const tip = useToolTip();
 *   <button {...tip.bind("save")}>
 *     {tip.current?.id === "save" ? <ToolTip label="Save" shortcut="S" animate={tip.current.animate} /> : null}
 *   </button>
 *
 * bind() sets onPointerEnter, onPointerLeave, onFocus, onBlur, and onPointerDown.
 * Put your own onClick on the button as usual.
 */

import { useEffect, useLayoutEffect, useRef, useState, type FocusEvent, type ReactNode } from "react";
import { createPortal } from "react-dom";

const tipDelayMs = 300;
const tipBridgeMs = 80;
const tipEase = "cubic-bezier(0.23, 1, 0.32, 1)";
const tipGap = 4;
const tipEdge = 8;

type Tip = { id: string; animate: boolean };

// The open description, plus show, hide, and press-to-dismiss.
// One hook can serve several controls. Moving between them skips the delay and the fade.
export function useToolTip() {
  const [current, setCurrent] = useState<Tip | null>(null);
  const currentRef = useRef<Tip | null>(null);
  const openTimer = useRef<number | null>(null);
  const closeTimer = useRef<number | null>(null);
  const held = useRef<string | null>(null);

  function setTip(next: Tip | null) {
    currentRef.current = next;
    setCurrent(next);
  }

  function clearOpen() {
    if (openTimer.current === null) return;
    window.clearTimeout(openTimer.current);
    openTimer.current = null;
  }

  function clearClose() {
    if (closeTimer.current === null) return;
    window.clearTimeout(closeTimer.current);
    closeTimer.current = null;
  }

  useEffect(() => {
    return () => {
      if (openTimer.current !== null) window.clearTimeout(openTimer.current);
      if (closeTimer.current !== null) window.clearTimeout(closeTimer.current);
    };
  }, []);

  // The popup is fixed, so a scroll would leave it behind the control.
  const open = current !== null;
  useEffect(() => {
    if (!open) return;
    function onScroll() {
      clearOpen();
      clearClose();
      currentRef.current = null;
      setCurrent(null);
    }
    window.addEventListener("scroll", onScroll, true);
    return () => window.removeEventListener("scroll", onScroll, true);
  }, [open]);

  const api = {
    current,
    // The five handlers a control needs. Spread them onto the button.
    bind(id: string) {
      return {
        onPointerEnter: () => api.show(id, true),
        onPointerLeave: () => api.hide(id),
        onFocus: (event: FocusEvent<HTMLElement>) => {
          if (event.currentTarget.matches(":focus-visible")) api.show(id, false);
        },
        onBlur: () => api.hide(id),
        onPointerDown: () => api.dismiss(id),
      };
    },
    show(id: string, fromPointer: boolean) {
      if (held.current === id) return;
      const visible = currentRef.current !== null;
      clearOpen();
      clearClose();
      const immediate = !fromPointer || visible;
      const animate =
        !visible &&
        !window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      if (immediate) {
        setTip({ id, animate });
        return;
      }
      openTimer.current = window.setTimeout(() => {
        openTimer.current = null;
        setTip({ id, animate });
      }, tipDelayMs);
    },
    hide(id: string, immediate = false) {
      if (held.current === id) held.current = null;
      clearOpen();
      if (immediate) {
        clearClose();
        setTip(null);
        return;
      }
      if (closeTimer.current !== null) return;
      closeTimer.current = window.setTimeout(() => {
        closeTimer.current = null;
        setTip(null);
      }, tipBridgeMs);
    },
    dismiss(id: string) {
      held.current = id;
      // The hold ends with the press, so a control that unmounts cannot stay muted.
      window.addEventListener("pointerup", () => { held.current = null; }, { once: true, capture: true });
      clearOpen();
      clearClose();
      setTip(null);
    },
  };
  return api;
}

type Box = { x: number; y: number };

// Name and shortcut, placed against the control that contains this element.
export function ToolTip({
  label,
  shortcut,
  animate,
  align = "center",
  place = "below",
}: {
  align?: "center" | "right" | "left";
  place?: "above" | "below";
  label: ReactNode;
  shortcut?: string;
  animate: boolean;
}) {
  const marker = useRef<HTMLSpanElement>(null);
  const [box, setBox] = useState<Box | null>(null);

  // Reads the control's position once, when the popup opens.
  useLayoutEffect(() => {
    const control = marker.current?.parentElement;
    if (!control) return;
    const rect = control.getBoundingClientRect();
    const x =
      align === "left" ? rect.left : align === "right" ? rect.right : rect.left + rect.width / 2;
    const y = place === "above" ? rect.top - tipGap : rect.bottom + tipGap;
    setBox({ x, y });
  }, [align, place]);

  return (
    <>
      <span ref={marker} hidden />
      {box ? createPortal(<ToolTipBubble box={box} label={label} shortcut={shortcut} animate={animate} align={align} place={place} />, document.body) : null}
    </>
  );
}

function ToolTipBubble({
  box,
  label,
  shortcut,
  animate,
  align,
  place,
}: {
  box: Box;
  label: ReactNode;
  shortcut?: string;
  animate: boolean;
  align: "center" | "right" | "left";
  place: "above" | "below";
}) {
  const [on, setOn] = useState(!animate);
  const bubble = useRef<HTMLSpanElement>(null);
  const [nudge, setNudge] = useState(0);

  // The top layer sits above modal dialogs, so the popup shows over them too.
  useLayoutEffect(() => {
    bubble.current?.showPopover();
  }, []);

  // Keeps the popup inside the window, like a control at the screen edge needs.
  useLayoutEffect(() => {
    const rect = bubble.current?.getBoundingClientRect();
    if (!rect) return;
    const over = rect.right - (window.innerWidth - tipEdge);
    const under = tipEdge - rect.left;
    setNudge(over > 0 ? -over : under > 0 ? under : 0);
  }, []);

  useEffect(() => {
    if (!animate) return;
    const frame = requestAnimationFrame(() => setOn(true));
    return () => cancelAnimationFrame(frame);
  }, [animate]);

  const shiftX = align === "center" ? "-50%" : align === "right" ? "-100%" : "0";
  const shiftY = place === "above" ? "-100%" : "0";

  return (
    <span
      ref={bubble}
      role="tooltip"
      popover="manual"
      className="pointer-events-none fixed top-0 right-auto bottom-auto left-0 m-0 flex overflow-visible border-0 items-center gap-2 rounded-[6px] bg-white template-label-small px-2 py-[4px] whitespace-nowrap text-text-secondary shadow-[0_2px_6px_rgb(0_0_0/0.35)]"
      style={{
        left: box.x + nudge,
        top: box.y,
        opacity: on ? 1 : 0,
        transform: `translate3d(${shiftX}, ${shiftY}, 0) translate3d(0, ${on ? 0 : 4}px, 0)`,
        transition: animate
          ? `opacity 150ms ${tipEase}, transform 150ms ${tipEase}`
          : "none",
      }}
    >
      {label}
      {shortcut ? <span className="text-text-tertiary">{shortcut}</span> : null}
    </span>
  );
}
