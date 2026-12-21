"use client";

/*
 * Select, polygon, and point tools.
 * The thumb sits on the selected tool.
 * Hover or focus shows the name and shortcut above the button.
 * Clicking search or pressing Cmd/Ctrl+S grows the toolbar into the address lookup.
 * Closing shrinks that same shell back to the toolbar.
 * The tool buttons show first, already selected, then the shell shrinks onto them.
 * Width and height ease together, the same way feature details expand.
 * Reduced motion skips the size change.
 */

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { useLatest } from "@/app/hooks/use-latest";
import { isCommandShortcut, useIsApplePlatform } from "@/app/hooks/use-command-key";
import { isTypingTarget } from "../sketch/events/keyboard";
import { useMap } from "../shared/map-context";
import { ToolTip, useToolTip } from "../shared/tool-tip";
import { AddressLookup } from "./address-lookup";

const tools = [
  {
    id: "pointer",
    label: "Select",
    shortcut: "V",
    src: "/icons/map/cursor-pointer.svg",
    width: 27,
    height: 27,
  },
  {
    id: "polygon",
    label: "Polygon",
    shortcut: "P",
    src: "/icons/map/pentagon.svg",
    width: 21,
    height: 21,
  },
  {
    id: "point",
    label: "Point",
    shortcut: "J",
    src: "/icons/map/location.svg",
    width: 24,
    height: 24,
  },
] as const;

const cell = 40;

const toolbarMaterial =
  "bg-surface-canvas shadow-sm border border-border-map";

const toolButtonClass =
  "group relative z-10 flex size-10 shrink-0 cursor-pointer items-center justify-center rounded-[8px] transition-transform duration-100 ease-out select-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-text-primary active:scale-[0.97] motion-reduce:transition-none motion-reduce:active:scale-100";

const hoverBoxClass =
  "pointer-events-none absolute top-1 left-1 size-8 rounded-[4px] bg-surface-translucent-placeholder-2 opacity-0 group-hover:opacity-100";

const dismissedLocate = new Set<number>();

type ShellSize = { width: number; height: number };

function sameSize(a: ShellSize, b: ShellSize) {
  return Math.abs(a.width - b.width) < 0.5 && Math.abs(a.height - b.height) < 0.5;
}

function prefersReducedMotion() {
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

// The tool radio group and its selected thumb.
export function MapToolbar({ startSearch = false }: { startSearch?: boolean }) {
  const router = useRouter();
  const { tool, setTool, linking, canEdit, projectId } = useMap();
  const index = tools.findIndex((item) => item.id === tool);
  const thumbX = index * cell;
  const tip = useToolTip();
  const [searching, setSearching] = useState(
    () => startSearch && !dismissedLocate.has(projectId),
  );
  const [closing, setClosing] = useState(false);
  const [sizePhase, setSizePhase] = useState<"idle" | "run">("idle");
  const [shellSize, setShellSize] = useState<ShellSize | null>(null);
  const apple = useIsApplePlatform();
  const canEditRef = useLatest(canEdit);
  const linkingRef = useLatest(linking);
  const searchingRef = useLatest(searching);
  const closingRef = useLatest(closing);
  const shellRef = useRef<HTMLDivElement>(null);
  const toolbarRef = useRef<HTMLDivElement>(null);
  const lookupRef = useRef<HTMLDivElement>(null);
  const toolbarSizeRef = useRef<ShellSize | null>(null);
  const targetSearchingRef = useRef(searching);
  const sizedRef = useRef(false);

  function readToolbarSize() {
    const toolbar = toolbarRef.current;
    if (!toolbar) return toolbarSizeRef.current;
    const rect = toolbar.getBoundingClientRect();
    const next = { width: rect.width, height: rect.height };
    if (next.width > 0 && next.height > 0) toolbarSizeRef.current = next;
    return toolbarSizeRef.current;
  }

  useEffect(() => {
    if (!startSearch) dismissedLocate.delete(projectId);
  }, [projectId, startSearch]);

  // Keep the resting toolbar size so close can shrink onto the buttons.
  useLayoutEffect(() => {
    if (searching || closing || sizePhase !== "idle") return;
    readToolbarSize();
  }, [searching, closing, sizePhase, tool]);

  // After the lookup mounts, ease the shell to that content's size.
  // Close shows the tools, then shrinks to the stored toolbar size.
  useLayoutEffect(() => {
    if (sizePhase !== "run" || sizedRef.current) return;
    if (shellSize === null) return;
    const next = closing
      ? readToolbarSize()
      : lookupRef.current
        ? { width: lookupRef.current.offsetWidth, height: lookupRef.current.offsetHeight }
        : null;
    if (!next) return;
    sizedRef.current = true;
    if (sameSize(shellSize, next)) {
      setSizePhase("idle");
      setShellSize(null);
      setClosing(false);
      setSearching(targetSearchingRef.current);
      return;
    }
    setShellSize(next);
  }, [searching, closing, sizePhase, shellSize]);

  // Cmd/Ctrl+S opens address search and stops the browser Save dialog.
  // Typing in another field leaves the shortcut idle, matching the other map keys.
  // Search stays open when the field itself has focus.
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key.toLowerCase() !== "s" || event.repeat || !isCommandShortcut(event)) return;
      if (!canEditRef.current || linkingRef.current) return;
      if (isTypingTarget(event.target) && !searchingRef.current) return;
      if (closingRef.current) return;
      event.preventDefault();
      openSearch();
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, [canEditRef, linkingRef, searchingRef, closingRef]);

  if (!canEdit || linking) return null;

  function armSizeToggle() {
    const shell = shellRef.current;
    if (!shell || prefersReducedMotion()) return false;
    sizedRef.current = false;
    setShellSize({ width: shell.offsetWidth, height: shell.offsetHeight });
    setSizePhase("run");
    return true;
  }

  function openSearch() {
    if (targetSearchingRef.current || closingRef.current) return;
    targetSearchingRef.current = true;
    armSizeToggle();
    setSearching(true);
  }

  function closeSearch() {
    if (!targetSearchingRef.current) return;
    targetSearchingRef.current = false;
    if (startSearch) dismissedLocate.add(projectId);
    if (armSizeToggle()) setClosing(true);
    else setSearching(false);
    if (startSearch) {
      router.replace(`/projects/${projectId}/map`);
    }
  }

  function onSizeTransitionEnd(event: React.TransitionEvent<HTMLDivElement>) {
    if (event.target !== event.currentTarget) return;
    if (event.propertyName !== "width" && event.propertyName !== "height") return;
    if (closing) {
      setClosing(false);
      setSearching(false);
      setSizePhase("idle");
      setShellSize(null);
      return;
    }
    if (targetSearchingRef.current !== searching) return;
    setSizePhase("idle");
    setShellSize(null);
  }

  // Moves the tool with the arrow keys.
  function onKeyDown(event: React.KeyboardEvent<HTMLDivElement>) {
    const next =
      event.key === "ArrowRight" || event.key === "ArrowDown"
        ? 1
        : event.key === "ArrowLeft" || event.key === "ArrowUp"
          ? -1
          : 0;
    if (next === 0) return;
    event.preventDefault();
    const wrapped = (index + next + tools.length) % tools.length;
    const nextTool = tools[wrapped];
    setTool(nextTool.id);
    event.currentTarget
      .querySelector<HTMLButtonElement>(`[aria-label="${nextTool.label}"]`)
      ?.focus();
  }

  const toolsHidden = searching && !closing;

  return (
    <div className="@container pointer-events-none absolute inset-0 z-40">
      <div
        ref={shellRef}
        style={shellSize ?? undefined}
        onTransitionEnd={onSizeTransitionEnd}
        className={`map-toolbar-shell pointer-events-auto absolute bottom-2 left-1/2 flex -translate-x-1/2 items-end justify-center${sizePhase === "run" ? " is-toggling-size" : ""}${
          closing ? " rounded-[8px] bg-surface-canvas shadow-sm" : ""
        }`}
      >
        <div
          ref={toolbarRef}
          aria-hidden={toolsHidden || undefined}
          className={`flex shrink-0 rounded-[8px] ${toolbarMaterial}${
            toolsHidden ? " pointer-events-none invisible absolute" : ""
          }${closing ? " pointer-events-none" : ""}`}
        >
            <div
              role="radiogroup"
              aria-label="Map tools"
              onKeyDown={onKeyDown}
              className="relative flex"
            >
              <span
                aria-hidden
                className="pointer-events-none absolute top-1 left-1 size-8 rounded-[4px] bg-border-selected"
                style={{ transform: `translate3d(${thumbX}px,0,0)` }}
              />
              {tools.map((item) => {
                const selected = tool === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    role="radio"
                    aria-checked={selected}
                    aria-label={item.label}
                    aria-keyshortcuts={item.shortcut}
                    tabIndex={selected ? 0 : -1}
                    onClick={() => {
                      setTool(item.id);
                      tip.dismiss(item.id);
                    }}
                    onPointerEnter={() => tip.show(item.id, true)}
                    onPointerLeave={() => tip.hide(item.id)}
                    onPointerDown={() => tip.dismiss(item.id)}
                    onFocus={() => tip.show(item.id, false)}
                    onBlur={() => tip.hide(item.id)}
                    className={toolButtonClass}
                  >
                    {selected ? null : <span aria-hidden className={hoverBoxClass} />}
                    <img
                      src={item.src}
                      alt=""
                      width={Math.round(item.width * 0.75)}
                      height={Math.round(item.height * 0.75)}
                      className={`relative max-w-none shrink-0 ${selected ? "brightness-0 invert" : ""}`}
                    />
                    {tip.current?.id === item.id ? (
                      <ToolTip
                        label={item.label}
                        shortcut={item.shortcut}
                        animate={tip.current.animate}
                        place="above"
                      />
                    ) : null}
                  </button>
                );
              })}
            </div>
            <button
              type="button"
              aria-label="Search address"
              aria-keyshortcuts={`${apple ? "Meta" : "Control"}+S`}
              onClick={() => {
                openSearch();
                tip.dismiss("search");
              }}
              onPointerEnter={() => tip.show("search", true)}
              onPointerLeave={() => tip.hide("search")}
              onPointerDown={() => tip.dismiss("search")}
              onFocus={() => tip.show("search", false)}
              onBlur={() => tip.hide("search")}
              className={toolButtonClass}
            >
              <span aria-hidden className={hoverBoxClass} />
              <img
                src="/icons/map/search-outline.svg"
                alt=""
                width={20}
                height={20}
                className="relative max-w-none shrink-0"
              />
              {tip.current?.id === "search" ? (
                <ToolTip
                  label="Search"
                  shortcut={`${apple ? "⌘" : "Ctrl+"}S`}
                  animate={tip.current.animate}
                  place="above"
                />
              ) : null}
            </button>
        </div>
        {searching ? (
          <div
            ref={lookupRef}
            className={`flex shrink-0${closing ? " pointer-events-none invisible absolute" : ""}`}
          >
            <AddressLookup onClose={closeSearch} />
          </div>
        ) : null}
      </div>
    </div>
  );
}
