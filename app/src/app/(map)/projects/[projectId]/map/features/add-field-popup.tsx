import Image from "next/image";
import { useEffect, useId, useLayoutEffect, useRef, useState, type RefObject } from "react";
import { createPortal } from "react-dom";
import { PopupContainer } from "@/app/components/popup/popup";
import { createFeatureAttribute } from "@/app/lib/maps/feature-document-actions";
import { isFeatureAttributeNameTaken } from "@/app/lib/maps/feature-documents";
import { trackBesideSidebar } from "../shared/sidebar-popup-position";
import { ToolTip, useToolTip } from "../shared/tool-tip";

export function AddFieldPopup({ triggerRef, projectId, featureId, attributeNames, onCreated, onClose }: {
  triggerRef: RefObject<HTMLButtonElement | null>;
  projectId: number;
  featureId: string;
  attributeNames: readonly string[];
  onCreated: (content: unknown[]) => void;
  onClose: () => void;
}) {
  const nameErrorId = useId();
  const tip = useToolTip();
  const [name, setName] = useState("");
  const [value, setValue] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const ref = useRef<HTMLDivElement>(null);
  const nameTaken = isFeatureAttributeNameTaken(attributeNames, name);

  useLayoutEffect(() => {
    const trigger = triggerRef.current;
    const panel = trigger?.closest("aside");
    const popup = ref.current;
    if (!trigger || !panel || !popup) return;
    return trackBesideSidebar(trigger, popup, () => {
      const box = panel.getBoundingClientRect();
      popup.style.left = Math.max(8, Math.min(box.right - 8, window.innerWidth - popup.offsetWidth - 8)) + "px";
      popup.style.top = Math.max(8, Math.min(box.top, window.innerHeight - popup.offsetHeight - 8)) + "px";
    });
  }, [triggerRef]);

  useEffect(() => {
    function dismissOutside(event: PointerEvent) {
      if (event.target instanceof Node && !ref.current?.contains(event.target) && !triggerRef.current?.contains(event.target)) onClose();
    }
    document.addEventListener("pointerdown", dismissOutside);
    return () => document.removeEventListener("pointerdown", dismissOutside);
  }, [onClose, triggerRef]);

  function close() {
    onClose();
    triggerRef.current?.focus();
  }

  async function createAttribute(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const label = name.trim();
    if (!label || saving || nameTaken) return;
    setSaving(true);
    setError(null);
    try {
      const content = await createFeatureAttribute(projectId, featureId, label, value);
      onCreated(content);
      close();
    } catch (cause) {
      console.error(cause);
      setError("Could not create the attribute.");
      setSaving(false);
    }
  }

  return createPortal(
    <PopupContainer ref={ref} role="dialog" aria-label="Text Attribute" className="fixed z-50 w-[280px] max-w-[calc(100vw-16px)]"
      onKeyDown={(event) => {
        event.stopPropagation();
        if (event.key === "Escape") close();
      }}
      onKeyUp={(event) => event.stopPropagation()}
    >
      <header className="-mx-1.5 -mt-1.5 flex h-9 items-center justify-between border-b border-border-map pl-[17px] pr-2">
        <span className="template-body-small">Text Attribute</span>
        <button type="button" aria-label="Close add field" {...tip.bind("close")} onClick={close} className="flex size-7 cursor-pointer items-center justify-center rounded hover:bg-surface-translucent-placeholder-2">
          <Image src="/icons/map/close-outline.svg" alt="" width={18} height={18} />
          {tip.current?.id === "close" ? <ToolTip label="Close" animate={tip.current.animate} /> : null}
        </button>
      </header>
      <form onSubmit={(event) => void createAttribute(event)} className="flex flex-col gap-2 px-[11px] pb-3 pt-[26px]">
        <label className="grid grid-cols-[3rem_minmax(0,1fr)] items-start gap-2">
          <span className="template-body-small pt-1 text-text-tertiary">Name</span>
          <span className="relative min-w-0">
            <input autoFocus aria-invalid={nameTaken} aria-describedby={nameTaken ? nameErrorId : undefined} value={name} onChange={(event) => setName(event.target.value)} className="template-body-small h-[25px] w-full min-w-0 rounded-[4px] border-[0.5px] border-border-map bg-surface-translucent-placeholder-2 px-2 text-text-primary outline-none focus:border-border-selected" />
            {nameTaken ? <span id={nameErrorId} role="status" className="template-body-small mt-1 block text-text-tertiary">Attribute already exists</span> : null}
          </span>
        </label>
        <label className="grid grid-cols-[3rem_minmax(0,1fr)] items-start gap-2">
          <span className="template-body-small pt-1 text-text-tertiary">Value</span>
          <textarea rows={1} value={value} onChange={(event) => setValue(event.target.value)} className="template-body-small field-sizing-content block min-h-[25px] w-full min-w-0 resize-none overflow-hidden [overflow-wrap:anywhere] rounded-[4px] border-[0.5px] border-border-map bg-surface-translucent-placeholder-2 px-2 py-1 text-text-primary outline-none focus:border-border-selected" />
        </label>
        {error ? <p role="alert" className="template-body-small text-text-primary">{error}</p> : null}
        <button type="submit" disabled={saving || name.trim().length === 0 || nameTaken} className="template-body-small mt-2 shrink-0 cursor-pointer self-end rounded-[4px] border-[0.5px] border-transparent bg-border-selected px-2 py-1 text-white hover:bg-[color-mix(in_srgb,var(--border-selected)_85%,black)] disabled:cursor-default disabled:bg-text-tertiary disabled:opacity-100">{saving ? "Adding…" : "Add Attribute"}</button>
      </form>
    </PopupContainer>,
    document.body,
  );
}
