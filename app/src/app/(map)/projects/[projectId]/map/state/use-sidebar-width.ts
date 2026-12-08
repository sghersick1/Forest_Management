"use client";

/*
 * Stored width and drag resize for a map sidebar.
 * start measures from the left edge. end measures from the right edge.
 */

import { useEffect, useRef, useState } from "react";

const defaultWidth = 224;
const defaultMinWidth = 200;

// Width, bounds, and pointer handlers for one sidebar.
export function useSidebarWidth(
  storageKey: string,
  edge: "start" | "end",
  open = true,
  minWidth = defaultMinWidth,
  occupiedWidthProperty?: string,
) {
  const asideRef = useRef<HTMLElement>(null);
  const dragging = useRef(false);
  const [width, setWidth] = useState(() => Math.max(defaultWidth, minWidth));
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const raw = localStorage.getItem(storageKey);
    const stored = raw === null ? Number.NaN : Number(raw);
    if (Number.isFinite(stored)) {
      setWidth(clampWidth(stored, asideRef.current?.parentElement, minWidth));
    }
    setReady(true);
  }, [storageKey, minWidth]);

  useEffect(() => {
    if (!ready) return;
    localStorage.setItem(storageKey, String(width));
  }, [ready, storageKey, width]);

  useEffect(() => {
    if (open) {
      setWidth((current) =>
        clampWidth(current, asideRef.current?.parentElement, minWidth),
      );
      return;
    }
    dragging.current = false;
    document.documentElement.classList.remove("sidebar-resizing");
  }, [open, minWidth]);

  useEffect(() => {
    // Keeps the sidebar inside the map after the window changes size.
    function onResize() {
      setWidth((current) =>
        clampWidth(current, asideRef.current?.parentElement, minWidth),
      );
    }

    window.addEventListener("resize", onResize);
    return () => {
      window.removeEventListener("resize", onResize);
      document.documentElement.classList.remove("sidebar-resizing");
    };
  }, [minWidth]);

  // Exposes the occupied width to the bottom panel between the sidebars.
  useEffect(() => {
    const parent = asideRef.current?.parentElement;
    if (!parent) return;
    const property = occupiedWidthProperty ?? (edge === "start" ? "--map-left-width" : "--map-right-width");
    parent.style.setProperty(property, open ? `${width}px` : "0px");
    return () => { parent.style.setProperty(property, "0px"); };
  }, [edge, width, open, occupiedWidthProperty]);

  // Starts a sidebar resize drag.
  function onPointerDown(event: React.PointerEvent<HTMLDivElement>) {
    event.preventDefault();
    dragging.current = true;
    event.currentTarget.setPointerCapture(event.pointerId);
    document.documentElement.classList.add("sidebar-resizing");
  }

  // Updates the sidebar width while the resize handle is dragged.
  function onPointerMove(event: React.PointerEvent<HTMLDivElement>) {
    if (!dragging.current) return;
    const aside = asideRef.current;
    const parent = aside?.parentElement;
    if (!aside || !parent) return;
    const bounds = aside.getBoundingClientRect();
    const next =
      edge === "start"
        ? event.clientX - bounds.left
        : bounds.right - event.clientX;
    setWidth(clampWidth(next, parent, minWidth));
  }

  // Ends the sidebar resize drag.
  function onPointerUp(event: React.PointerEvent<HTMLDivElement>) {
    dragging.current = false;
    document.documentElement.classList.remove("sidebar-resizing");
    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId);
    }
  }

  return {
    asideRef,
    width,
    minWidth,
    onPointerDown,
    onPointerMove,
    onPointerUp,
  };
}

// Keeps the sidebar between its minimum and 45% of the map width.
function clampWidth(
  width: number,
  parent: Element | null | undefined,
  minWidth: number,
) {
  const max = parent ? parent.clientWidth * 0.45 : Number.POSITIVE_INFINITY;
  return Math.round(Math.min(Math.max(width, minWidth), max));
}
