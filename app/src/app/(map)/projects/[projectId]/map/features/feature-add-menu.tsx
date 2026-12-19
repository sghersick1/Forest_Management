import { AddFieldPopup } from "./add-field-popup";
import Image from "next/image";
import { useEffect, useId, useRef, useState, type FocusEvent, type ReactNode, type RefObject } from "react";
import { createPortal } from "react-dom";
import { useMap } from "../shared/map-context";
import { useAnchoredMenu } from "../shared/anchored-menu";

const entries = [
  { label: "Text", icon: "/icons/map/detail-add-text.svg" },
  { label: "Photo", icon: "/icons/map/detail-add-photo.svg" },
  { label: "Action", icon: "/icons/map/detail-add-action.svg" },
];

type TipBind = {
  onPointerEnter: () => void;
  onPointerLeave: () => void;
  onFocus: (event: FocusEvent<HTMLElement>) => void;
  onBlur: () => void;
  onPointerDown: () => void;
};

export function FeatureAddMenu({ className, attributeNames, onCreated, tipBind, children }: {
  className: string;
  attributeNames: readonly string[];
  onCreated: (content: unknown[]) => void;
  tipBind?: TipBind;
  children: ReactNode;
}) {
  const { projectId, createAction, selectedFeature } = useMap();
  const [creating, setCreating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  async function addAction() {
    if (creating) return;
    setCreating(true);
    setError(null);
    try { await createAction(selectedFeature ?? undefined); }
    catch { setError("Could not create action. Please try again."); }
    finally { setCreating(false); }
  }
  const triggerRef = useRef<HTMLButtonElement>(null);
  const id = useId();
  const [open, setOpen] = useState(false);

  const [fieldOpen, setFieldOpen] = useState(false);

  return (
    <>
      <button
        ref={triggerRef}
        disabled={creating}
        type="button"
        aria-label="Add field"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={open ? id : undefined}
        {...tipBind}
        onClick={() => { setFieldOpen(false); setOpen((value) => !value); }}
        onKeyUp={(event) => {
          if (event.key === "Escape") event.stopPropagation();
        }}
        className={className}
      >
        {children}
      </button>
      {open ? <AddMenu id={id} triggerRef={triggerRef} onDismiss={setOpen} onText={() => setFieldOpen(true)} onAction={() => void addAction()} /> : null}
      {error && <p role="alert" className="template-body-small text-text-primary">{error}</p>}
      {fieldOpen && selectedFeature ? (
        <AddFieldPopup
          triggerRef={triggerRef}
          projectId={projectId}
          featureId={selectedFeature}
          attributeNames={attributeNames}
          onCreated={onCreated}
          onClose={() => setFieldOpen(false)}
        />
      ) : null}
    </>
  );
}

function AddMenu({
  id,
  triggerRef,
  onDismiss,
  onText,
  onAction,
}: {
  id: string;
  triggerRef: RefObject<HTMLButtonElement | null>;
  onText: () => void;
  onAction: () => void;
  onDismiss: (open: false) => void;
}) {
  const menuRef = useRef<HTMLDivElement>(null);
  useAnchoredMenu(triggerRef, menuRef, "left");

  useEffect(() => {
    menuRef.current?.querySelector<HTMLElement>('[role="menuitem"]')?.focus();

    function onPointerDown(event: PointerEvent) {
      const target = event.target;
      if (!(target instanceof Node)) return;
      if (menuRef.current?.contains(target) || triggerRef.current?.contains(target)) return;
      onDismiss(false);
    }

    document.addEventListener("pointerdown", onPointerDown);
    return () => document.removeEventListener("pointerdown", onPointerDown);
  }, [onDismiss, triggerRef]);

  function closeAndRestoreFocus() {
    onDismiss(false);
    triggerRef.current?.focus();
  }

  return createPortal(
    <div
      ref={menuRef}
      id={id}
      role="menu"
      aria-label="Add field"
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget) && event.relatedTarget !== triggerRef.current) {
          onDismiss(false);
        }
      }}
      onKeyUp={(event) => event.stopPropagation()}
      onKeyDown={(event) => {
        event.stopPropagation();
        if (event.key === "Escape") {
          event.preventDefault();
          closeAndRestoreFocus();
          return;
        }
        if (event.key === "Tab") {
          closeAndRestoreFocus();
          return;
        }
        if (event.key !== "ArrowDown" && event.key !== "ArrowUp") return;
        event.preventDefault();
        const items = Array.from(event.currentTarget.querySelectorAll<HTMLButtonElement>('[role="menuitem"]'));
        const current = items.indexOf(document.activeElement as HTMLButtonElement);
        const step = event.key === "ArrowDown" ? 1 : -1;
        items[(current + step + items.length) % items.length]?.focus();
      }}
      className="fixed z-50 w-[220px] rounded-[12px] border border-border-map bg-surface-canvas p-1.5 shadow-lg"
      style={{ left: 0, top: 0 }}
    >
      {entries.map(({ label, icon }) => (
        <button
          key={label}
          type="button"
          role="menuitem"
          tabIndex={-1}
          onClick={() => {
            closeAndRestoreFocus();
            if (label === "Text") onText();
            if (label === "Action") onAction();
          }}
          className="flex w-full cursor-pointer items-center gap-2 rounded-[8px] border-0 px-2 py-1.5 text-left hover:bg-surface-translucent-placeholder-2 focus-visible:bg-surface-translucent-placeholder-2 focus-visible:outline-none"
        >
          <Image src={icon} alt="" width={16} height={16} className="shrink-0" />
          <span className="template-body-medium min-w-0 flex-1 text-text-primary">{label}</span>
        </button>
      ))}
    </div>,
    document.body,
  );
}
