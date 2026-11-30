"use client";

/*
 * Glyph status control for one action row.
 * The mark darkens on hover. The menu lists the four statuses with no search field.
 */

import Image from "next/image";
import { useEffect, useId, useLayoutEffect, useRef, useState, type KeyboardEvent, type RefObject } from "react";
import { createPortal } from "react-dom";
import {
  ACTION_STATUSES,
  actionStatusLabel,
  type ActionStatus,
} from "@/lib/actions/action-status";

function ActionStatusIcon({ status }: { status: ActionStatus }) {
  return <Image src={`/icons/map/action-status-${status}.svg`} alt="" width={16} height={16} className="shrink-0" />;
}

// Opens the status menu from the glyph. Click does not select the row.
// The detail pill adds the status name beside the glyph.
export function ActionStatusButton({
  status,
  onStatus,
  showLabel = false,
}: {
  status: ActionStatus;
  onStatus: (status: ActionStatus) => void;
  showLabel?: boolean;
}) {
  const triggerRef = useRef<HTMLButtonElement>(null);
  const [open, setOpen] = useState(false);
  const label = actionStatusLabel(status);
  const className = showLabel
    ? "inline-flex h-6 max-w-full shrink-0 items-center gap-1 rounded-full bg-surface-canvas px-1.5 text-text-tertiary action-detail-pill cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-text-primary"
    : "inline-flex size-5 shrink-0 cursor-pointer items-center justify-center rounded-[4px] border-0 bg-transparent p-0 transition-[filter,transform] duration-150 ease-out focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-text-primary [@media(hover:hover)_and_(pointer:fine)]:hover:brightness-[0.8] active:scale-[0.97]";

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label={`${label}. Change status`}
        onMouseDown={(event) => {
          // Keep the glyph from taking focus so the row does not stick in focus-within hover.
          event.preventDefault();
          event.stopPropagation();
        }}
        onClick={(event) => {
          event.stopPropagation();
          setOpen((value) => !value);
        }}
        onKeyDown={(event) => event.stopPropagation()}
        className={className}
      >
        <ActionStatusIcon status={status} />
        {showLabel ? (
          <span className="template-body-small min-w-0 truncate">{label}</span>
        ) : null}
      </button>
      {open ? (
        <ActionStatusMenu
          triggerRef={triggerRef}
          current={status}
          align={showLabel ? "left" : "right"}
          onSelect={onStatus}
          onClose={(restoreFocus) => {
            setOpen(false);
            if (restoreFocus) {
              triggerRef.current?.focus();
              return;
            }
            // Menu unmount can hand focus back to the trigger; clear that next frame.
            const active = document.activeElement;
            if (active instanceof HTMLElement) active.blur();
            requestAnimationFrame(() => {
              if (document.activeElement === triggerRef.current) triggerRef.current?.blur();
            });
          }}
        />
      ) : null}
    </>
  );
}

function ActionStatusMenu({
  triggerRef,
  current,
  align = "right",
  onSelect,
  onClose,
}: {
  triggerRef: RefObject<HTMLButtonElement | null>;
  current: ActionStatus;
  align?: "left" | "right";
  onSelect: (status: ActionStatus) => void;
  onClose: (restoreFocus: boolean) => void;
}) {
  const listId = useId();
  const menuRef = useRef<HTMLDivElement>(null);
  const [highlight, setHighlight] = useState(() => Math.max(0, ACTION_STATUSES.findIndex((status) => status.id === current)));
  const [entered, setEntered] = useState(false);
  const active = ACTION_STATUSES[highlight] ?? ACTION_STATUSES[0];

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
  }, [align, triggerRef]);

  useEffect(() => {
    const id = requestAnimationFrame(() => setEntered(true));
    return () => cancelAnimationFrame(id);
  }, []);

  useEffect(() => {
    menuRef.current?.focus();
  }, []);

  useEffect(() => {
    function onPointerDown(event: PointerEvent) {
      const target = event.target;
      if (!(target instanceof Node)) return;
      if (menuRef.current?.contains(target)) return;
      if (triggerRef.current?.contains(target)) return;
      onClose(false);
    }
    document.addEventListener("pointerdown", onPointerDown);
    return () => document.removeEventListener("pointerdown", onPointerDown);
  }, [onClose, triggerRef]);

  function pick(status: ActionStatus) {
    onSelect(status);
    onClose(false);
  }

  function onKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    const shortcut = ACTION_STATUSES.find((status) => status.shortcut === event.key);
    if (shortcut) {
      event.preventDefault();
      pick(shortcut.id);
      return;
    }
    if (event.key === "ArrowDown") {
      event.preventDefault();
      setHighlight((value) => (value + 1) % ACTION_STATUSES.length);
      return;
    }
    if (event.key === "ArrowUp") {
      event.preventDefault();
      setHighlight((value) => (value - 1 + ACTION_STATUSES.length) % ACTION_STATUSES.length);
      return;
    }
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      pick(active.id);
      return;
    }
    if (event.key === "Escape") {
      event.preventDefault();
      onClose(true);
      return;
    }
    if (event.key === "Tab") onClose(false);
  }

  return createPortal(
    <div
      ref={menuRef}
      role="listbox"
      id={listId}
      tabIndex={-1}
      aria-label="Change status"
      aria-activedescendant={`${listId}-${active.id}`}
      data-entered={entered ? "" : undefined}
      onClick={(event) => event.stopPropagation()}
      onKeyDown={onKeyDown}
      className="fixed z-50 w-[220px] rounded-[12px] bg-surface-canvas p-1 opacity-0 shadow-[0_8px_24px_rgba(0,0,0,0.12),0_2px_6px_rgba(0,0,0,0.06)] outline-none transition-[opacity,transform] duration-150 ease-out [transform:scale(0.96)] focus:outline-none focus-visible:outline-none data-entered:opacity-100 data-entered:[transform:scale(1)] motion-reduce:transition-opacity motion-reduce:[transform:none] motion-reduce:data-entered:[transform:none]"
      style={{ left: 0, top: 0 }}
    >
      {ACTION_STATUSES.map((status, index) => {
        const selected = status.id === current;
        return (
          <div
            key={status.id}
            id={`${listId}-${status.id}`}
            role="option"
            aria-selected={selected}
          >
            <button
              type="button"
              tabIndex={-1}
              onMouseEnter={() => setHighlight(index)}
              onMouseDown={(event) => {
                event.preventDefault();
                pick(status.id);
              }}
              className={`flex w-full cursor-pointer items-center gap-2 rounded-[6px] border-0 px-2 py-1.5 text-left ${index === highlight ? "bg-surface-translucent-placeholder" : "bg-transparent"}`}
            >
              <ActionStatusIcon status={status.id} />
              <span className="template-body-medium min-w-0 flex-1 text-text-primary">{status.label}</span>
              <span className="flex items-center gap-1.5 text-text-tertiary">
                {selected ? <CheckIcon /> : <span className="size-4" aria-hidden="true" />}
                <span className="template-body-small w-3 text-center">{status.shortcut}</span>
              </span>
            </button>
          </div>
        );
      })}
    </div>,
    document.body,
  );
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

function CheckIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true" className="block text-text-primary">
      <path d="M3.5 8.2 6.4 11.1 12.5 4.9" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}
